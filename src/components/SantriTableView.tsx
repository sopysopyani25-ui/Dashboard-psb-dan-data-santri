import { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  LayoutGrid,
  Plus,
  RefreshCw,
  Search,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { Gender } from '../types/psb';
import {
  ActiveStudent,
  ALL_GRADES,
  cleanParentOccupation,
  GradeLevel,
  SIBLING_FOLLOWUP_LABELS,
  SiblingFollowUpStatus,
  SMA_GRADES,
  SMP_GRADES,
} from '../types/santri';
import {
  computeAutoDistributeUpdates,
  doesStudentMatchRombel,
  formatRombelLabel,
  getRombelsForGrade,
  getRombelsForGradeAndGender,
  isUnassignedRombel,
  loadRombelConfig,
  resolveStudentDisplayRombel,
  RombelConfig,
  UNASSIGNED_ROMBEL,
} from '../services/rombelService';
import { exportSantriCsv } from './SantriOverviewView';

function summarizeSiblingBadge(item: ActiveStudent): {
  label: string;
  title: string;
  toneClass: string;
} | null {
  const rawName = (item.siblingName || '').trim();
  const hasRecord =
    item.siblingFollowUpStatus !== 'tidak_ada' || rawName.length > 0;
  if (!hasRecord) return null;

  const nameParts = rawName
    .split(/[,;|/]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const firstFull = nameParts[0] || 'Saudara';
  const shortName = firstFull.split(/\s+/)[0] || firstFull;

  const noteExtraMatches = (item.siblingNotes || '').match(/Adik #\d+:/gi);
  const extraCount =
    Math.max(0, nameParts.length - 1) +
    (noteExtraMatches ? noteExtraMatches.length : 0);

  const targetYear = (item.siblingTargetYear || '').trim();
  const pieces = [shortName];
  if (targetYear) {
    pieces.push(`TA ${targetYear}`);
  }
  const baseLabel = pieces.join(' • ');
  const label = extraCount > 0 ? `${baseLabel} +${extraCount} lainnya` : baseLabel;

  const statusLabel = SIBLING_FOLLOWUP_LABELS[item.siblingFollowUpStatus];
  const title = `${statusLabel}${rawName ? ` — ${rawName}` : ''}${
    targetYear ? ` (Target TA ${targetYear})` : ''
  }. Klik untuk lihat detail lengkap.`;

  const toneClass =
    item.siblingFollowUpStatus === 'potensial_psb'
      ? 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
      : item.siblingFollowUpStatus === 'sudah_difollow_up'
        ? 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100'
        : 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100';

  return { label, title, toneClass };
}

interface SantriTableViewProps {
  mode: 'smp' | 'sma' | 'all';
  students: ActiveStudent[];
  activeYear: string;
  rombelConfig?: RombelConfig;
  onAddNew: (defaultUnit?: 'SMP IT' | 'SMA IT') => void;
  onEdit: (student: ActiveStudent, focusSection?: 'sibling') => void;
  onDelete: (student: ActiveStudent) => void;
  onOpenPromotion?: () => void;
  onOpenRombelConfig?: () => void;
  onBatchAssignRombel?: (
    updates: Array<{ id: string; className: string }>
  ) => Promise<void>;
  readOnly?: boolean;
}

export function SantriTableView({
  mode,
  students,
  activeYear,
  rombelConfig,
  onAddNew,
  onEdit,
  onDelete,
  onOpenPromotion,
  onOpenRombelConfig,
  onBatchAssignRombel,
  readOnly = false,
}: SantriTableViewProps) {
  const effectiveRombelConfig = rombelConfig || loadRombelConfig();
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState<'ALL' | Gender>('ALL');
  const [gradeFilter, setGradeFilter] = useState<'ALL' | GradeLevel>('ALL');
  const [rombelFilter, setRombelFilter] = useState<string>('ALL');
  const [occupationFilter, setOccupationFilter] = useState<string>('ALL');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [siblingFilter, setSiblingFilter] = useState<
    'ALL' | 'HAS_SIBLING' | SiblingFollowUpStatus
  >('ALL');
  const [unitFilter, setUnitFilter] = useState<'ALL' | 'SMP IT' | 'SMA IT'>('ALL');

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkTargetRombel, setBulkTargetRombel] = useState<string>('');
  const [bulkWorking, setBulkWorking] = useState(false);
  const [inlineBusyId, setInlineBusyId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Auto-distribute modal state
  const [autoModalOpen, setAutoModalOpen] = useState(false);
  const [autoGrade, setAutoGrade] = useState<GradeLevel>(
    mode === 'sma' ? 'Kelas 10' : 'Kelas 7'
  );
  const [autoGender, setAutoGender] = useState<Gender>('Putra');
  const [autoScope, setAutoScope] = useState<'unassigned' | 'all'>('unassigned');
  const [autoOrder, setAutoOrder] = useState<'alphabetical' | 'random'>('random');
  const [autoWorking, setAutoWorking] = useState(false);

  const canAssignRombel = !readOnly && Boolean(onBatchAssignRombel);

  const baseList = useMemo(() => {
    return students.filter((s) => {
      if (mode === 'smp' && s.unitLevel !== 'SMP IT') return false;
      if (mode === 'sma' && s.unitLevel !== 'SMA IT') return false;
      return true;
    });
  }, [students, mode]);

  const gradeOptions =
    mode === 'smp'
      ? SMP_GRADES
      : mode === 'sma'
        ? SMA_GRADES
        : unitFilter === 'SMP IT'
          ? SMP_GRADES
          : unitFilter === 'SMA IT'
            ? SMA_GRADES
            : ALL_GRADES;

  const rombelYearKey =
    activeYear === 'ALL'
      ? baseList[0]?.academicYear || '2026/2027'
      : activeYear;

  const rombelFilterOptions = useMemo(() => {
    const gradesToInclude = gradeFilter === 'ALL' ? gradeOptions : [gradeFilter];
    const labels: string[] = [];
    const seen = new Set<string>();
    for (const grade of gradesToInclude) {
      const defs = getRombelsForGrade(effectiveRombelConfig, rombelYearKey, grade);
      for (const def of defs) {
        if (genderFilter !== 'ALL' && def.gender !== genderFilter) continue;
        const lbl = formatRombelLabel(def);
        if (!seen.has(lbl)) {
          seen.add(lbl);
          labels.push(lbl);
        }
      }
    }
    return labels;
  }, [effectiveRombelConfig, rombelYearKey, gradeFilter, gradeOptions, genderFilter]);

  const occupationOptions = useMemo(() => {
    return Array.from(
      new Set(
        baseList
          .map((s) => cleanParentOccupation(s.parentOccupation))
          .filter((val) => val.length > 0)
      )
    ).sort((a, b) => a.localeCompare(b));
  }, [baseList]);

  const regionOptions = useMemo(() => {
    return Array.from(
      new Set(
        baseList
          .map((s) => s.originRegion.trim())
          .filter((val) => val.length > 0)
      )
    ).sort((a, b) => a.localeCompare(b));
  }, [baseList]);

  const filtered = useMemo(() => {
    return baseList.filter((s) => {
      if (mode === 'all' && unitFilter !== 'ALL' && s.unitLevel !== unitFilter) {
        return false;
      }
      if (genderFilter !== 'ALL' && s.gender !== genderFilter) return false;
      if (gradeFilter !== 'ALL' && s.gradeLevel !== gradeFilter) return false;
      if (rombelFilter !== 'ALL') {
        if (rombelFilter === UNASSIGNED_ROMBEL) {
          if (!isUnassignedRombel(s.className)) return false;
        } else {
          const disp = resolveStudentDisplayRombel(
            s,
            effectiveRombelConfig,
            s.academicYear || rombelYearKey
          );
          if (disp.label !== rombelFilter && s.className.trim() !== rombelFilter) {
            return false;
          }
        }
      }
      if (
        occupationFilter !== 'ALL' &&
        cleanParentOccupation(s.parentOccupation) !== occupationFilter
      ) {
        return false;
      }
      if (
        regionFilter !== 'ALL' &&
        s.originRegion.trim() !== regionFilter
      ) {
        return false;
      }
      if (siblingFilter === 'HAS_SIBLING') {
        if (s.siblingFollowUpStatus === 'tidak_ada') return false;
      } else if (
        siblingFilter !== 'ALL' &&
        s.siblingFollowUpStatus !== siblingFilter
      ) {
        return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = [
          s.nis,
          s.fullName,
          s.className,
          s.dormitoryRoom,
          s.originSchool,
          s.originSchoolAddress,
          s.originRegion,
          s.guardianName,
          s.parentOccupation,
          s.guardianPhone,
          s.siblingName,
          s.siblingEducationLevel,
          s.siblingTargetYear,
          s.siblingNotes,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    baseList,
    mode,
    unitFilter,
    genderFilter,
    gradeFilter,
    rombelFilter,
    effectiveRombelConfig,
    rombelYearKey,
    occupationFilter,
    regionFilter,
    siblingFilter,
    search,
  ]);

  const selectedStudents = useMemo(
    () => filtered.filter((s) => selectedIds.has(s.id)),
    [filtered, selectedIds]
  );

  const selectedGenders = useMemo(
    () => Array.from(new Set(selectedStudents.map((s) => s.gender))),
    [selectedStudents]
  );
  const selectedGrades = useMemo(
    () => Array.from(new Set(selectedStudents.map((s) => s.gradeLevel))),
    [selectedStudents]
  );

  const canBulkMoveToRombel =
    selectedStudents.length > 0 &&
    selectedGenders.length === 1 &&
    selectedGrades.length === 1;

  const bulkRombelOptions = useMemo(() => {
    if (!canBulkMoveToRombel) return [];
    const yr = selectedStudents[0]?.academicYear || rombelYearKey;
    return getRombelsForGradeAndGender(
      effectiveRombelConfig,
      yr,
      selectedGrades[0],
      selectedGenders[0]
    ).map(formatRombelLabel);
  }, [
    canBulkMoveToRombel,
    selectedStudents,
    selectedGrades,
    selectedGenders,
    effectiveRombelConfig,
    rombelYearKey,
  ]);

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((s) => selectedIds.has(s.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((s) => s.id)));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const showNotice = (msg: string) => {
    setActionNotice(msg);
    window.setTimeout(() => setActionNotice(null), 4000);
  };

  const handleInlineRombelChange = async (
    student: ActiveStudent,
    nextClassName: string
  ) => {
    if (!onBatchAssignRombel) return;
    setInlineBusyId(student.id);
    try {
      await onBatchAssignRombel([{ id: student.id, className: nextClassName }]);
    } finally {
      setInlineBusyId(null);
    }
  };

  const handleBulkMove = async (targetClassName: string) => {
    if (!onBatchAssignRombel || selectedStudents.length === 0) return;
    if (!targetClassName) return;
    setBulkWorking(true);
    try {
      await onBatchAssignRombel(
        selectedStudents.map((s) => ({ id: s.id, className: targetClassName }))
      );
      showNotice(
        `${selectedStudents.length} santri dipindahkan ke ${targetClassName}.`
      );
      setSelectedIds(new Set());
      setBulkTargetRombel('');
    } finally {
      setBulkWorking(false);
    }
  };

  // Auto-distribute calculations
  const autoTargetRombels = useMemo(
    () =>
      getRombelsForGradeAndGender(
        effectiveRombelConfig,
        rombelYearKey,
        autoGrade,
        autoGender
      ),
    [effectiveRombelConfig, rombelYearKey, autoGrade, autoGender]
  );

  const autoPoolStudents = useMemo(() => {
    return baseList.filter((s) => {
      if (s.gradeLevel !== autoGrade || s.gender !== autoGender) return false;
      if (autoScope === 'unassigned') return isUnassignedRombel(s.className);
      return true;
    });
  }, [baseList, autoGrade, autoGender, autoScope]);

  const handleRunAutoDistribute = async () => {
    if (
      !onBatchAssignRombel ||
      autoPoolStudents.length === 0 ||
      autoTargetRombels.length === 0
    ) {
      return;
    }
    setAutoWorking(true);
    try {
      const updates = computeAutoDistributeUpdates(
        autoPoolStudents,
        autoTargetRombels,
        autoOrder
      );
      await onBatchAssignRombel(updates);
      showNotice(
        `Berhasil membagi ${updates.length} santri ${autoGender === 'Putra' ? 'Ikhwan' : 'Akhwat'} ${autoGrade} secara merata ke ${autoTargetRombels.length} rombel.`
      );
      setAutoModalOpen(false);
    } finally {
      setAutoWorking(false);
    }
  };

  const putraCount = baseList.filter((a) => a.gender === 'Putra').length;
  const putriCount = baseList.filter((a) => a.gender === 'Putri').length;

  const titleText =
    mode === 'smp'
      ? 'Data Santri Aktif SMP IT Ummul Quro Tasikmalaya (Kelas 7–9)'
      : mode === 'sma'
        ? 'Data Santri Aktif SMA IT Ummul Quro Tasikmalaya (Kelas 10–12)'
        : 'Seluruh Data Santri Aktif SMP IT & SMA IT Ummul Quro Tasikmalaya';

  return (
    <div className="space-y-4">
      {/* Header Summary Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900">{titleText}</h2>
          <p className="text-xs text-slate-500 tabular-nums">
            Total {baseList.length} santri · Ikhwan (Putra): {putraCount} · Akhwat (Putri): {putriCount}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!readOnly && onOpenRombelConfig && (
            <button
              type="button"
              onClick={onOpenRombelConfig}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-sky-700" />
              <span>Kelola Rombel</span>
            </button>
          )}
          {canAssignRombel && (
            <button
              type="button"
              onClick={() => {
                setAutoGrade(
                  gradeFilter !== 'ALL'
                    ? gradeFilter
                    : mode === 'sma'
                      ? 'Kelas 10'
                      : 'Kelas 7'
                );
                setAutoGender(genderFilter !== 'ALL' ? genderFilter : 'Putra');
                setAutoModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-sky-50 border border-sky-200 text-sky-900 text-xs font-semibold rounded-lg hover:bg-sky-100 transition-colors cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5 text-sky-700" />
              <span>Bagi Otomatis</span>
            </button>
          )}
          {!readOnly && onOpenPromotion && (
            <button
              type="button"
              onClick={onOpenPromotion}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-teal-50 border border-teal-200 text-teal-900 text-xs font-semibold rounded-lg hover:bg-teal-100 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-teal-700" />
              <span>Naik Kelas</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              exportSantriCsv(
                filtered,
                rombelFilter !== 'ALL'
                  ? `${activeYear}-${rombelFilter.replace(/[^a-zA-Z0-9]+/g, '-')}`
                  : activeYear
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV ({filtered.length})</span>
          </button>
          {!readOnly && (
            <button
              type="button"
              onClick={() => onAddNew(mode === 'sma' ? 'SMA IT' : 'SMP IT')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-sky-700 text-white text-xs font-semibold rounded-lg hover:bg-sky-800 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Santri</span>
            </button>
          )}
        </div>
      </div>

      {actionNotice && (
        <div className="px-4 py-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-semibold text-emerald-900">
          {actionNotice}
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari NIS, nama, sekolah asal, rombel, wali..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-sky-700"
          />
        </div>

        {mode === 'all' && (
          <select
            aria-label="Filter Unit Jenjang"
            value={unitFilter}
            onChange={(e) => {
              setUnitFilter(e.target.value as 'ALL' | 'SMP IT' | 'SMA IT');
              setGradeFilter('ALL');
              setRombelFilter('ALL');
            }}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-sky-700"
          >
            <option value="ALL">Semua Unit</option>
            <option value="SMP IT">SMP IT</option>
            <option value="SMA IT">SMA IT</option>
          </select>
        )}

        <select
          aria-label="Filter Tingkat Kelas"
          value={gradeFilter}
          onChange={(e) => {
            setGradeFilter(e.target.value as 'ALL' | GradeLevel);
            setRombelFilter('ALL');
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-sky-700"
        >
          <option value="ALL">Semua Tingkat</option>
          {gradeOptions.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter Gender"
          value={genderFilter}
          onChange={(e) => {
            setGenderFilter(e.target.value as 'ALL' | Gender);
            setRombelFilter('ALL');
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-sky-700"
        >
          <option value="ALL">Semua Gender</option>
          <option value="Putra">Ikhwan (Putra)</option>
          <option value="Putri">Akhwat (Putri)</option>
        </select>

        <select
          aria-label="Filter Rombel"
          value={rombelFilter}
          onChange={(e) => setRombelFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-sky-700"
        >
          <option value="ALL">Semua Rombel</option>
          <option value={UNASSIGNED_ROMBEL}>{UNASSIGNED_ROMBEL}</option>
          {rombelFilterOptions.map((lbl) => (
            <option key={lbl} value={lbl}>
              {lbl}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter Profesi Orang Tua"
          value={occupationFilter}
          onChange={(e) => setOccupationFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-sky-700"
        >
          <option value="ALL">Semua Profesi Ortu</option>
          {occupationOptions.map((occ) => (
            <option key={occ} value={occ}>
              {occ}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter Asal Daerah"
          value={regionFilter}
          onChange={(e) => setRegionFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-sky-700"
        >
          <option value="ALL">Semua Asal Daerah</option>
          {regionOptions.map((reg) => (
            <option key={reg} value={reg}>
              {reg}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter Saudara Kandung Follow Up PSB"
          value={siblingFilter}
          onChange={(e) =>
            setSiblingFilter(
              e.target.value as 'ALL' | 'HAS_SIBLING' | SiblingFollowUpStatus
            )
          }
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-sky-700"
        >
          <option value="ALL">Semua Status Saudara</option>
          <option value="HAS_SIBLING">Ada Saudara (Prospek PSB)</option>
          <option value="potensial_psb">Perlu Follow Up PSB</option>
          <option value="sudah_difollow_up">Sudah Difollow Up</option>
          <option value="sudah_daftar">Sudah Daftar PSB</option>
          <option value="tidak_ada">Belum Ada Saudara Terdata</option>
        </select>
      </div>

      {/* Bulk Action Bar */}
      {canAssignRombel && selectedStudents.length > 0 && (
        <div className="bg-sky-50 border border-sky-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-sky-950 font-semibold">
            {selectedStudents.length} santri dipilih
            {!canBulkMoveToRombel && (
              <span className="font-normal text-amber-900 ml-2">
                — pilih santri dari 1 tingkat &amp; 1 gender yang sama agar rombel tidak tercampur.
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canBulkMoveToRombel && (
              <>
                <select
                  aria-label="Pilih rombel tujuan massal"
                  value={bulkTargetRombel}
                  onChange={(e) => setBulkTargetRombel(e.target.value)}
                  className="px-2.5 py-1.5 text-xs font-medium bg-white border border-sky-300 rounded-lg text-slate-800"
                >
                  <option value="">Pilih rombel tujuan...</option>
                  <option value={UNASSIGNED_ROMBEL}>{UNASSIGNED_ROMBEL}</option>
                  {bulkRombelOptions.map((lbl) => (
                    <option key={lbl} value={lbl}>
                      {lbl}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!bulkTargetRombel || bulkWorking}
                  onClick={() => handleBulkMove(bulkTargetRombel)}
                  className="px-3 py-1.5 bg-sky-700 text-white text-xs font-semibold rounded-lg hover:bg-sky-800 disabled:opacity-50 cursor-pointer"
                >
                  {bulkWorking ? 'Memindahkan...' : 'Pindahkan'}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedIds(new Set());
                setBulkTargetRombel('');
              }}
              className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                {canAssignRombel && (
                  <th className="py-3 pl-4 pr-2 w-9">
                    <input
                      type="checkbox"
                      aria-label="Pilih semua santri tampil"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      className="rounded border-slate-300 text-sky-700 cursor-pointer"
                    />
                  </th>
                )}
                <th className="py-3 px-4">NIS & TA</th>
                <th className="py-3 px-4">Nama Santri & Gender</th>
                <th className="py-3 px-4">Unit, Rombel & Asrama</th>
                <th className="py-3 px-4">Sekolah Asal & Alamat Sekolah</th>
                <th className="py-3 px-4">Wali & Profesi Orang Tua</th>
                <th className="py-3 px-4">Saudara Kandung (Follow Up PSB)</th>
                <th className="py-3 px-4">Daerah Asal</th>
                {!readOnly && <th className="py-3 px-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={(readOnly ? 7 : 8) + (canAssignRombel ? 1 : 0)}
                    className="py-12 text-center text-slate-500"
                  >
                    Tidak ada data santri yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const compatibleDefs = getRombelsForGradeAndGender(
                    effectiveRombelConfig,
                    item.academicYear || rombelYearKey,
                    item.gradeLevel,
                    item.gender
                  );
                  const compatibleLabels = compatibleDefs.map(formatRombelLabel);
                  const resolved = resolveStudentDisplayRombel(
                    item,
                    effectiveRombelConfig,
                    item.academicYear || rombelYearKey
                  );
                  const currentSelectVal = resolved.assigned
                    ? resolved.label
                    : UNASSIGNED_ROMBEL;

                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-slate-50/70 align-top ${
                        selectedIds.has(item.id) ? 'bg-sky-50/40' : ''
                      }`}
                    >
                      {canAssignRombel && (
                        <td className="py-3 pl-4 pr-2">
                          <input
                            type="checkbox"
                            aria-label={`Pilih ${item.fullName}`}
                            checked={selectedIds.has(item.id)}
                            onChange={() => toggleSelectOne(item.id)}
                            className="rounded border-slate-300 text-sky-700 cursor-pointer mt-1"
                          />
                        </td>
                      )}

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono text-xs font-bold text-slate-900">
                          {item.nis}
                        </div>
                        <div className="font-mono text-[11px] text-sky-700 mt-0.5">
                          TA {item.academicYear}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {item.fullName}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {item.gender === 'Putra'
                            ? 'Ikhwan (Putra)'
                            : 'Akhwat (Putri)'}
                        </div>
                      </td>

                      <td className="py-3 px-4 min-w-[180px]">
                        <div className="text-xs font-semibold text-slate-700 mb-1">
                          {item.unitLevel} · {item.gradeLevel}
                        </div>
                        {canAssignRombel ? (
                          <select
                            aria-label={`Rombel ${item.fullName}`}
                            disabled={inlineBusyId === item.id}
                            value={currentSelectVal}
                            onChange={(e) =>
                              handleInlineRombelChange(item, e.target.value)
                            }
                            className={`w-full max-w-[195px] px-2 py-1 text-xs font-medium border rounded-md cursor-pointer focus:outline-none focus:border-sky-700 disabled:opacity-50 ${
                              resolved.assigned
                                ? item.gender === 'Putra'
                                  ? 'bg-sky-50 border-sky-200 text-sky-950'
                                  : 'bg-teal-50 border-teal-200 text-teal-950'
                                : 'bg-amber-50 border-amber-200 text-amber-900'
                            }`}
                          >
                            <option value={UNASSIGNED_ROMBEL}>
                              {UNASSIGNED_ROMBEL}
                            </option>
                            {compatibleLabels.map((lbl) => (
                              <option key={lbl} value={lbl}>
                                {lbl}
                              </option>
                            ))}
                            {resolved.assigned &&
                              !compatibleLabels.includes(resolved.label) && (
                                <option value={resolved.label}>
                                  {resolved.label}
                                </option>
                              )}
                          </select>
                        ) : (
                          <div className="text-xs font-medium text-slate-800">
                            {resolved.label}
                          </div>
                        )}
                        <div className="text-[11px] text-slate-500 mt-1">
                          {item.dormitoryRoom || 'Asrama belum dicatat'}
                        </div>
                      </td>

                      <td className="py-3 px-4 max-w-[240px]">
                        <div className="font-medium text-slate-800">
                          {item.originSchool}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                          {item.originSchoolAddress || '-'}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800">
                          {item.guardianName}
                        </div>
                        {(() => {
                          const occ = cleanParentOccupation(item.parentOccupation);
                          return occ ? (
                            <div className="text-xs font-semibold text-sky-800 mt-0.5">
                              {occ}
                            </div>
                          ) : (
                            <div className="text-xs font-normal text-slate-300 mt-0.5">
                              -
                            </div>
                          );
                        })()}
                        <div className="font-mono text-xs text-slate-500 mt-0.5 tabular-nums">
                          {item.guardianPhone}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {(() => {
                          const badge = summarizeSiblingBadge(item);
                          if (!badge) {
                            return (
                              <span className="text-xs text-slate-300">-</span>
                            );
                          }
                          if (readOnly) {
                            return (
                              <span
                                title={badge.title}
                                className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-semibold border rounded-full whitespace-nowrap ${badge.toneClass}`}
                              >
                                {badge.label}
                              </span>
                            );
                          }
                          return (
                            <button
                              type="button"
                              onClick={() => onEdit(item, 'sibling')}
                              title={badge.title}
                              className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-semibold border rounded-full whitespace-nowrap transition-colors cursor-pointer ${badge.toneClass}`}
                            >
                              {badge.label}
                            </button>
                          );
                        })()}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                        {item.originRegion}
                      </td>

                      {!readOnly && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEdit(item)}
                              title="Edit data santri"
                              className="p-1.5 text-slate-600 hover:text-sky-700 hover:bg-sky-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(item)}
                              title="Hapus data santri"
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Auto-Distribute Modal */}
      {autoModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => !autoWorking && setAutoModalOpen(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Bagi Otomatis / Acak Merata Rombel
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Membagi santri secara merata sesuai rombel aktif khusus gender yang dipilih.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !autoWorking && setAutoModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tingkat Kelas
                  </label>
                  <select
                    value={autoGrade}
                    onChange={(e) => setAutoGrade(e.target.value as GradeLevel)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    {(mode === 'smp'
                      ? SMP_GRADES
                      : mode === 'sma'
                        ? SMA_GRADES
                        : ALL_GRADES
                    ).map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Gender
                  </label>
                  <select
                    value={autoGender}
                    onChange={(e) => setAutoGender(e.target.value as Gender)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="Putra">Ikhwan (Putra)</option>
                    <option value="Putri">Akhwat (Putri)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Cakupan Santri
                  </label>
                  <select
                    value={autoScope}
                    onChange={(e) =>
                      setAutoScope(e.target.value as 'unassigned' | 'all')
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="unassigned">
                      Hanya Belum Pembagian Rombel
                    </option>
                    <option value="all">Bagi Ulang Semua</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Metode Pembagian
                  </label>
                  <select
                    value={autoOrder}
                    onChange={(e) =>
                      setAutoOrder(e.target.value as 'alphabetical' | 'random')
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="random">Acak Merata</option>
                    <option value="alphabetical">Urut Nama (A–Z)</option>
                  </select>
                </div>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                <div className="font-bold text-slate-800">
                  Simulasi Pembagian ({autoPoolStudents.length} santri →{' '}
                  {autoTargetRombels.length} rombel)
                </div>
                {autoTargetRombels.length === 0 ? (
                  <p className="text-amber-800">
                    Belum ada rombel {autoGender === 'Putra' ? 'Ikhwan' : 'Akhwat'}{' '}
                    aktif untuk {autoGrade}. Silakan tambahkan dulu di tombol{' '}
                    <strong>Kelola Rombel</strong>.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {autoTargetRombels.map((def, idx) => {
                      const addCount =
                        Math.floor(autoPoolStudents.length / autoTargetRombels.length) +
                        (idx < autoPoolStudents.length % autoTargetRombels.length
                          ? 1
                          : 0);
                      const existingKeep =
                        autoScope === 'unassigned'
                          ? baseList.filter((s) =>
                              doesStudentMatchRombel(s, def)
                            ).length
                          : 0;
                      return (
                        <span
                          key={def.id}
                          className="inline-flex items-center px-2.5 py-1 bg-white border border-slate-300 rounded-md font-mono text-[11px] text-slate-800"
                        >
                          {formatRombelLabel(def)}: +{addCount}
                          {existingKeep > 0 ? ` (total ${existingKeep + addCount})` : ''}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAutoModalOpen(false)}
                disabled={autoWorking}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={
                  autoWorking ||
                  autoPoolStudents.length === 0 ||
                  autoTargetRombels.length === 0
                }
                onClick={handleRunAutoDistribute}
                className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 disabled:opacity-50 cursor-pointer"
              >
                {autoWorking
                  ? 'Membagi...'
                  : `Bagi ${autoPoolStudents.length} Santri Sekarang`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
