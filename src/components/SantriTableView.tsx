import { useMemo, useState } from 'react';
import { Download, Edit3, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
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
  onAddNew: (defaultUnit?: 'SMP IT' | 'SMA IT') => void;
  onEdit: (student: ActiveStudent, focusSection?: 'sibling') => void;
  onDelete: (student: ActiveStudent) => void;
  onOpenPromotion?: () => void;
  readOnly?: boolean;
}

export function SantriTableView({
  mode,
  students,
  activeYear,
  onAddNew,
  onEdit,
  onDelete,
  onOpenPromotion,
  readOnly = false,
}: SantriTableViewProps) {
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState<'ALL' | Gender>('ALL');
  const [gradeFilter, setGradeFilter] = useState<'ALL' | GradeLevel>('ALL');
  const [occupationFilter, setOccupationFilter] = useState<string>('ALL');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [siblingFilter, setSiblingFilter] = useState<
    'ALL' | 'HAS_SIBLING' | SiblingFollowUpStatus
  >('ALL');
  const [unitFilter, setUnitFilter] = useState<'ALL' | 'SMP IT' | 'SMA IT'>('ALL');

  const baseList = useMemo(() => {
    return students.filter((s) => {
      if (mode === 'smp' && s.unitLevel !== 'SMP IT') return false;
      if (mode === 'sma' && s.unitLevel !== 'SMA IT') return false;
      return true;
    });
  }, [students, mode]);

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
    occupationFilter,
    regionFilter,
    siblingFilter,
    search,
  ]);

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

  const putraCount = baseList.filter((a) => a.gender === 'Putra').length;
  const putriCount = baseList.filter((a) => a.gender === 'Putri').length;

  const titleText =
    mode === 'smp'
      ? 'Data Santri Aktif SMP IT Ummul Quro Tasikmalaya (Kelas 7–9)'
      : mode === 'sma'
        ? 'Data Santri Aktif SMA IT Ummul Quro Tasikmalaya (Kelas 10–12)'
        : 'Seluruh Data Santri Aktif SMP IT & SMA IT Ummul Quro Tasikmalaya';

  return (
    <div className="space-y-5">
      {/* Header Summary Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900">{titleText}</h2>
          <p className="text-xs text-slate-500 tabular-nums">
            Total {baseList.length} santri · Ikhwan (Putra): {putraCount} · Akhwat (Putri): {putriCount}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!readOnly && onOpenPromotion && (
            <button
              type="button"
              onClick={onOpenPromotion}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-50 border border-teal-200 text-teal-900 text-xs font-semibold rounded-lg hover:bg-teal-100 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-teal-700" />
              <span>Naik Kelas & Impor PSB</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => exportSantriCsv(filtered, activeYear)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV ({filtered.length})</span>
          </button>
          {!readOnly && (
            <button
              type="button"
              onClick={() => onAddNew(mode === 'sma' ? 'SMA IT' : 'SMP IT')}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-sky-700 text-white text-xs font-semibold rounded-lg hover:bg-sky-800 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Santri</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari NIS, nama, sekolah asal, alamat sekolah, profesi wali..."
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
          onChange={(e) => setGradeFilter(e.target.value as 'ALL' | GradeLevel)}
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
          onChange={(e) => setGenderFilter(e.target.value as 'ALL' | Gender)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-sky-700"
        >
          <option value="ALL">Semua Gender</option>
          <option value="Putra">Ikhwan (Putra)</option>
          <option value="Putri">Akhwat (Putri)</option>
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

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="py-3 px-4">NIS & TA</th>
                <th className="py-3 px-4">Nama Santri & Gender</th>
                <th className="py-3 px-4">Unit, Kelas & Asrama</th>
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
                  <td colSpan={readOnly ? 7 : 8} className="py-12 text-center text-slate-500">
                    Tidak ada data santri yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono text-xs font-bold text-slate-900">
                        {item.nis}
                      </div>
                      <div className="font-mono text-[11px] text-sky-700 mt-0.5">
                        TA {item.academicYear}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">
                        {item.fullName}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {item.gender === 'Putra'
                          ? 'Ikhwan (Putra)'
                          : 'Akhwat (Putri)'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">
                        {item.unitLevel} · {item.gradeLevel} ({item.className})
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {item.dormitoryRoom || 'Asrama belum dicatat'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 max-w-[240px]">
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

                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-700">
                      {item.originRegion}
                    </td>

                    {!readOnly && (
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
