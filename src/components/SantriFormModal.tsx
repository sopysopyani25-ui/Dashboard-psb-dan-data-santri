import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { formatFirestoreErrorForUi } from '../firebase';
import {
  DEFAULT_ACADEMIC_YEAR,
  estimateSiblingPsbYearsFromGrade,
  Gender,
  normalizeSiblingGradeValue,
  SIBLING_GRADE_OPTIONS,
  TargetLevel,
} from '../types/psb';
import {
  ActiveStudent,
  ActiveStudentFormInput,
  cleanParentOccupation,
  GradeLevel,
  PARENT_OCCUPATION_OPTIONS,
  SIBLING_EDUCATION_OPTIONS,
  SIBLING_FOLLOWUP_LABELS,
  SiblingFollowUpStatus,
  SMA_GRADES,
  SMP_GRADES,
} from '../types/santri';
import {
  formatRombelLabel,
  getRombelsForGradeAndGender,
  isUnassignedRombel,
  loadRombelConfig,
  RombelConfig,
  UNASSIGNED_ROMBEL,
} from '../services/rombelService';
import {
  normalizeGradeForUnit,
  validateActiveStudentInput,
} from '../utils/santriValidation';

interface SantriFormModalProps {
  open: boolean;
  editingStudent: ActiveStudent | null;
  defaultUnit?: TargetLevel;
  availableYears: string[];
  defaultAcademicYear: string;
  rombelConfig?: RombelConfig;
  focusSection?: 'sibling' | null;
  onClose: () => void;
  onSubmit: (data: ActiveStudentFormInput) => Promise<void>;
}

function buildInitial(
  editing: ActiveStudent | null,
  defaultUnit: TargetLevel,
  defaultAcademicYear: string
): ActiveStudentFormInput {
  if (editing) {
    return {
      academicYear: editing.academicYear || defaultAcademicYear,
      nis: editing.nis,
      fullName: editing.fullName,
      gender: editing.gender,
      unitLevel: editing.unitLevel,
      gradeLevel: editing.gradeLevel,
      className: editing.className,
      dormitoryRoom: editing.dormitoryRoom,
      originRegion: editing.originRegion,
      originSchool: editing.originSchool,
      originSchoolAddress: editing.originSchoolAddress,
      guardianName: editing.guardianName,
      guardianPhone: editing.guardianPhone,
      parentOccupation: cleanParentOccupation(editing.parentOccupation),
      siblingFollowUpStatus: editing.siblingFollowUpStatus || 'tidak_ada',
      siblingName: editing.siblingName || '',
      siblingEducationLevel: editing.siblingEducationLevel || '',
      siblingTargetYear: editing.siblingTargetYear || '',
      siblingNotes: editing.siblingNotes || '',
    };
  }

  return {
    academicYear: defaultAcademicYear || DEFAULT_ACADEMIC_YEAR,
    nis: `UQ-${defaultUnit === 'SMP IT' ? 'SMP' : 'SMA'}-${Math.floor(1000 + Math.random() * 9000)}`,
    fullName: '',
    gender: 'Putra',
    unitLevel: defaultUnit,
    gradeLevel: defaultUnit === 'SMP IT' ? 'Kelas 7' : 'Kelas 10',
    className: UNASSIGNED_ROMBEL,
    dormitoryRoom: '',
    originRegion: 'Kota Tasikmalaya',
    originSchool: '',
    originSchoolAddress: '',
    guardianName: '',
    guardianPhone: '',
    parentOccupation: PARENT_OCCUPATION_OPTIONS[2],
    siblingFollowUpStatus: 'tidak_ada',
    siblingName: '',
    siblingEducationLevel: '',
    siblingTargetYear: '',
    siblingNotes: '',
  };
}

export function SantriFormModal({
  open,
  editingStudent,
  defaultUnit = 'SMP IT',
  availableYears,
  defaultAcademicYear,
  rombelConfig,
  focusSection = null,
  onClose,
  onSubmit,
}: SantriFormModalProps) {
  const effectiveRombelConfig = rombelConfig || loadRombelConfig();
  const [form, setForm] = useState<ActiveStudentFormInput>(() =>
    buildInitial(editingStudent, defaultUnit, defaultAcademicYear)
  );
  const [customOccupationMode, setCustomOccupationMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [highlightSibling, setHighlightSibling] = useState(false);
  const siblingSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      const init = buildInitial(editingStudent, defaultUnit, defaultAcademicYear);
      setForm(init);
      setCustomOccupationMode(
        Boolean(
          init.parentOccupation &&
            !PARENT_OCCUPATION_OPTIONS.includes(init.parentOccupation)
        )
      );
      setError(null);
      if (focusSection === 'sibling') {
        setHighlightSibling(true);
        const scrollTimer = window.setTimeout(() => {
          siblingSectionRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        }, 80);
        const clearTimer = window.setTimeout(() => {
          setHighlightSibling(false);
        }, 2000);
        return () => {
          window.clearTimeout(scrollTimer);
          window.clearTimeout(clearTimer);
        };
      }
      setHighlightSibling(false);
    }
  }, [open, editingStudent, defaultUnit, defaultAcademicYear, focusSection]);

  if (!open) return null;

  const gradeOptions: GradeLevel[] =
    form.unitLevel === 'SMP IT' ? SMP_GRADES : SMA_GRADES;

  const yearChoices = Array.from(
    new Set([...availableYears, form.academicYear || DEFAULT_ACADEMIC_YEAR])
  ).sort((a, b) => a.localeCompare(b));

  const compatibleRombels = getRombelsForGradeAndGender(
    effectiveRombelConfig,
    form.academicYear || defaultAcademicYear,
    form.gradeLevel,
    form.gender
  );
  const compatibleLabels = compatibleRombels.map(formatRombelLabel);

  const handleUnitChange = (nextUnit: TargetLevel) => {
    const nextGrade = normalizeGradeForUnit(nextUnit, form.gradeLevel);
    const nextValidLabels = getRombelsForGradeAndGender(
      effectiveRombelConfig,
      form.academicYear || defaultAcademicYear,
      nextGrade,
      form.gender
    ).map(formatRombelLabel);
    setForm((prev) => ({
      ...prev,
      unitLevel: nextUnit,
      gradeLevel: nextGrade,
      className: nextValidLabels.includes(prev.className)
        ? prev.className
        : UNASSIGNED_ROMBEL,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateActiveStudentInput(form);
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSubmit(form);
      onClose();
    } catch (err) {
      setError(
        formatFirestoreErrorForUi(err, 'Gagal menyimpan data santri.')
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl shadow-lg my-6 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {editingStudent
                ? 'Edit Data Santri Aktif'
                : 'Tambah Data Santri Aktif'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              SMP IT - SMA IT Ummul Quro Tasikmalaya
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-4 max-h-[80vh] overflow-y-auto"
        >
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tahun Ajaran
              </label>
              <select
                value={form.academicYear}
                onChange={(e) =>
                  setForm({ ...form, academicYear: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-mono"
              >
                {yearChoices.map((yr) => (
                  <option key={yr} value={yr}>
                    TA {yr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nomor Induk Santri (NIS)
              </label>
              <input
                type="text"
                required
                value={form.nis}
                onChange={(e) => setForm({ ...form, nis: e.target.value })}
                placeholder="UQ-SMP-2601"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Gender
              </label>
              <select
                value={form.gender}
                onChange={(e) => {
                  const nextGender = e.target.value as Gender;
                  const nextValidLabels = getRombelsForGradeAndGender(
                    effectiveRombelConfig,
                    form.academicYear || defaultAcademicYear,
                    form.gradeLevel,
                    nextGender
                  ).map(formatRombelLabel);
                  setForm((prev) => ({
                    ...prev,
                    gender: nextGender,
                    className: nextValidLabels.includes(prev.className)
                      ? prev.className
                      : UNASSIGNED_ROMBEL,
                  }));
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Putra">Ikhwan (Putra)</option>
                <option value="Putri">Akhwat (Putri)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Lengkap Santri
            </label>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="Contoh: Muhammad Rayyan Al-Fatih"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Unit Jenjang
              </label>
              <select
                value={form.unitLevel}
                onChange={(e) =>
                  handleUnitChange(e.target.value as TargetLevel)
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="SMP IT">SMP IT</option>
                <option value="SMA IT">SMA IT</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tingkat Kelas
              </label>
              <select
                value={form.gradeLevel}
                onChange={(e) => {
                  const nextGrade = e.target.value as GradeLevel;
                  const nextValidLabels = getRombelsForGradeAndGender(
                    effectiveRombelConfig,
                    form.academicYear || defaultAcademicYear,
                    nextGrade,
                    form.gender
                  ).map(formatRombelLabel);
                  setForm((prev) => ({
                    ...prev,
                    gradeLevel: nextGrade,
                    className: nextValidLabels.includes(prev.className)
                      ? prev.className
                      : UNASSIGNED_ROMBEL,
                  }));
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {gradeOptions.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Rombel / Kelas ({form.gender === 'Putra' ? 'Ikhwan' : 'Akhwat'})
              </label>
              <select
                value={form.className || UNASSIGNED_ROMBEL}
                onChange={(e) =>
                  setForm({ ...form, className: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value={UNASSIGNED_ROMBEL}>{UNASSIGNED_ROMBEL}</option>
                {compatibleLabels.map((lbl) => (
                  <option key={lbl} value={lbl}>
                    {lbl}
                  </option>
                ))}
                {!isUnassignedRombel(form.className) &&
                  !compatibleLabels.includes(form.className) && (
                    <option value={form.className}>
                      {form.className} (Saat ini)
                    </option>
                  )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Asrama / Kamar
              </label>
              <input
                type="text"
                value={form.dormitoryRoom}
                onChange={(e) =>
                  setForm({ ...form, dormitoryRoom: e.target.value })
                }
                placeholder="Contoh: Asrama Abu Bakar · Kmr 02"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Daerah Asal / Domisili
              </label>
              <input
                type="text"
                required
                value={form.originRegion}
                onChange={(e) =>
                  setForm({ ...form, originRegion: e.target.value })
                }
                placeholder="Kota Tasikmalaya"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Sekolah Asal & Alamat Sekolah */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Sekolah Asal
              </label>
              <input
                type="text"
                required
                value={form.originSchool}
                onChange={(e) =>
                  setForm({ ...form, originSchool: e.target.value })
                }
                placeholder="Contoh: SDIT Ummul Quro / SMPN 2 Tasikmalaya"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Alamat Sekolah Asal
              </label>
              <input
                type="text"
                value={form.originSchoolAddress}
                onChange={(e) =>
                  setForm({ ...form, originSchoolAddress: e.target.value })
                }
                placeholder="Contoh: Jl. Paseh No. 45, Kec. Cihideung, Kota Tasikmalaya"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Wali & Profesi Pekerjaan Orang Tua */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Wali Santri
              </label>
              <input
                type="text"
                required
                value={form.guardianName}
                onChange={(e) =>
                  setForm({ ...form, guardianName: e.target.value })
                }
                placeholder="Nama orang tua / wali"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Profesi / Pekerjaan Orang Tua
              </label>
              {customOccupationMode ? (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={form.parentOccupation}
                    onChange={(e) =>
                      setForm({ ...form, parentOccupation: e.target.value })
                    }
                    placeholder="Ketik profesi orang tua"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setCustomOccupationMode(false);
                      setForm({
                        ...form,
                        parentOccupation: '',
                      });
                    }}
                    className="px-2 py-1 text-xs text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer shrink-0"
                  >
                    Pilih
                  </button>
                </div>
              ) : (
                <select
                  value={
                    !form.parentOccupation
                      ? ''
                      : PARENT_OCCUPATION_OPTIONS.includes(form.parentOccupation)
                        ? form.parentOccupation
                        : '__custom__'
                  }
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setCustomOccupationMode(true);
                      setForm({ ...form, parentOccupation: '' });
                    } else {
                      setForm({ ...form, parentOccupation: e.target.value });
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">— Belum diisi —</option>
                  {PARENT_OCCUPATION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                  <option value="__custom__">Ketik Profesi Lainnya...</option>
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                No. WhatsApp Wali
              </label>
              <input
                type="text"
                required
                value={form.guardianPhone}
                onChange={(e) =>
                  setForm({ ...form, guardianPhone: e.target.value })
                }
                placeholder="0812-3456-7890"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>

          {/* Data Saudara Kandung untuk Follow Up PSB Tahun Ke Depan */}
          <div
            ref={siblingSectionRef}
            className={`p-4 bg-sky-50/60 border rounded-xl space-y-3.5 transition-all ${
              highlightSibling
                ? 'border-sky-500 ring-2 ring-sky-300'
                : 'border-sky-200'
            }`}
          >
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide text-sky-900">
                Data Saudara Kandung (Follow Up PSB Tahun Ke Depan)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Catat adik / saudara kandung santri sebagai prospek calon pendaftar PSB periode berikutnya
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status Prospek Saudara Kandung
              </label>
              <select
                value={form.siblingFollowUpStatus}
                onChange={(e) => {
                  const nextStatus = e.target.value as SiblingFollowUpStatus;
                  setForm((prev) => ({
                    ...prev,
                    siblingFollowUpStatus: nextStatus,
                    siblingEducationLevel:
                      nextStatus !== 'tidak_ada' && !prev.siblingEducationLevel
                        ? SIBLING_EDUCATION_OPTIONS[3]
                        : prev.siblingEducationLevel,
                    siblingTargetYear:
                      nextStatus !== 'tidak_ada' && !prev.siblingTargetYear
                        ? '2027/2028'
                        : prev.siblingTargetYear,
                  }));
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {(
                  [
                    'tidak_ada',
                    'potensial_psb',
                    'sudah_difollow_up',
                    'sudah_daftar',
                  ] as SiblingFollowUpStatus[]
                ).map((st) => (
                  <option key={st} value={st}>
                    {SIBLING_FOLLOWUP_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            {form.siblingFollowUpStatus !== 'tidak_ada' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nama Saudara Kandung *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.siblingName}
                      onChange={(e) =>
                        setForm({ ...form, siblingName: e.target.value })
                      }
                      placeholder="Contoh: Zaydan Al-Fatih"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Kelas Asli / Jenjang Saat Ini
                    </label>
                    {(() => {
                      const normalizedEdu = normalizeSiblingGradeValue(
                        form.siblingEducationLevel
                      );
                      const isStandardOption =
                        normalizedEdu === '' ||
                        (SIBLING_GRADE_OPTIONS as readonly string[]).includes(
                          normalizedEdu
                        ) ||
                        SIBLING_EDUCATION_OPTIONS.includes(normalizedEdu);
                      return (
                        <>
                          <select
                            value={
                              isStandardOption ? normalizedEdu : '__custom__'
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === '__custom__') {
                                setForm({ ...form, siblingEducationLevel: '' });
                                return;
                              }
                              const gradeEst = val
                                ? estimateSiblingPsbYearsFromGrade(val)
                                : null;
                              setForm((prev) => ({
                                ...prev,
                                siblingEducationLevel: val,
                                siblingTargetYear:
                                  gradeEst?.defaultTargetYear ||
                                  prev.siblingTargetYear,
                              }));
                            }}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                          >
                            <option value="">
                              Belum Dikonfirmasi (Ikut Tahun Lahir)
                            </option>
                            <optgroup label="Kelas Asli (Otomatis Geser Target TA)">
                              {SIBLING_GRADE_OPTIONS.map((g) => (
                                <option key={g} value={g}>
                                  {g}
                                </option>
                              ))}
                            </optgroup>
                            <optgroup label="Kategori Umum">
                              {SIBLING_EDUCATION_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </optgroup>
                            <option value="__custom__">
                              Tulis Jenjang Lain...
                            </option>
                          </select>
                          {!isStandardOption && (
                            <input
                              type="text"
                              value={form.siblingEducationLevel}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  siblingEducationLevel: e.target.value,
                                })
                              }
                              placeholder="Misal: SD Kelas 4"
                              className="mt-1.5 w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                            />
                          )}
                        </>
                      );
                    })()}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Target Tahun PSB
                    </label>
                    <input
                      type="text"
                      value={form.siblingTargetYear}
                      onChange={(e) =>
                        setForm({ ...form, siblingTargetYear: e.target.value })
                      }
                      placeholder="Contoh: 2027/2028"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-mono"
                    />
                  </div>
                </div>

                {(() => {
                  const gradeEstimate = estimateSiblingPsbYearsFromGrade(
                    form.siblingEducationLevel
                  );
                  if (!gradeEstimate) return null;
                  return (
                    <div className="p-2.5 bg-white border border-teal-200 rounded-lg flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-bold bg-teal-100 text-teal-900 border border-teal-300 rounded-md">
                        ✅ Terverifikasi: {gradeEstimate.gradeLabel} (TA Aktif{' '}
                        {gradeEstimate.activeAcademicYear})
                      </span>
                      {gradeEstimate.smpBadgeLabel && (
                        <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-md tabular-nums">
                          {gradeEstimate.smpBadgeLabel}
                        </span>
                      )}
                      {gradeEstimate.smaBadgeLabel && (
                        <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-bold bg-indigo-50 text-indigo-900 border border-indigo-200 rounded-md tabular-nums">
                          {gradeEstimate.smaBadgeLabel}
                        </span>
                      )}
                    </div>
                  );
                })()}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Catatan Follow Up PSB Saudara
                  </label>
                  <input
                    type="text"
                    value={form.siblingNotes}
                    onChange={(e) =>
                      setForm({ ...form, siblingNotes: e.target.value })
                    }
                    placeholder="Contoh: Minat masuk SMP IT tahun depan, tawarkan promo saudara kandung."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Data Santri'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
