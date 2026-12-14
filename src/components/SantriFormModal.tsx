import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { DEFAULT_ACADEMIC_YEAR, Gender, TargetLevel } from '../types/psb';
import {
  ActiveStudent,
  ActiveStudentFormInput,
  estimateSiblingPsbProjection,
  GradeLevel,
  normalizeSiblingGender,
  PARENT_OCCUPATION_OPTIONS,
  SIBLING_FOLLOWUP_LABELS,
  SiblingFollowUpStatus,
  SiblingGender,
  SMA_GRADES,
  SMP_GRADES,
} from '../types/santri';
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
      parentOccupation: editing.parentOccupation,
      siblingFollowUpStatus: editing.siblingFollowUpStatus || 'tidak_ada',
      siblingName: editing.siblingName || '',
      siblingGender: normalizeSiblingGender(editing.siblingGender),
      siblingBirthYear: editing.siblingBirthYear || '',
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
    className: defaultUnit === 'SMP IT' ? '7A Ikhwan' : '10 IPA Ikhwan',
    dormitoryRoom: '',
    originRegion: 'Kota Tasikmalaya',
    originSchool: '',
    originSchoolAddress: '',
    guardianName: '',
    guardianPhone: '',
    parentOccupation: PARENT_OCCUPATION_OPTIONS[2],
    siblingFollowUpStatus: 'tidak_ada',
    siblingName: '',
    siblingGender: '',
    siblingBirthYear: '',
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
  onClose,
  onSubmit,
}: SantriFormModalProps) {
  const [form, setForm] = useState<ActiveStudentFormInput>(() =>
    buildInitial(editingStudent, defaultUnit, defaultAcademicYear)
  );
  const [customOccupationMode, setCustomOccupationMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
    }
  }, [open, editingStudent, defaultUnit, defaultAcademicYear]);

  if (!open) return null;

  const gradeOptions: GradeLevel[] =
    form.unitLevel === 'SMP IT' ? SMP_GRADES : SMA_GRADES;

  const yearChoices = Array.from(
    new Set([...availableYears, form.academicYear || DEFAULT_ACADEMIC_YEAR])
  ).sort((a, b) => a.localeCompare(b));

  const handleUnitChange = (nextUnit: TargetLevel) => {
    const nextGrade = normalizeGradeForUnit(nextUnit, form.gradeLevel);
    setForm((prev) => ({
      ...prev,
      unitLevel: nextUnit,
      gradeLevel: nextGrade,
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
        err instanceof Error ? err.message : 'Gagal menyimpan data santri.'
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
                onChange={(e) =>
                  setForm({ ...form, gender: e.target.value as Gender })
                }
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
                onChange={(e) =>
                  setForm({ ...form, gradeLevel: e.target.value as GradeLevel })
                }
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
                Rombel / Kelas
              </label>
              <input
                type="text"
                required
                value={form.className}
                onChange={(e) =>
                  setForm({ ...form, className: e.target.value })
                }
                placeholder="7A Ikhwan / 10 IPA Akhwat"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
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
                    required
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
                        parentOccupation: PARENT_OCCUPATION_OPTIONS[2],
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
                    PARENT_OCCUPATION_OPTIONS.includes(form.parentOccupation)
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
          <div className="p-4 bg-sky-50/60 border border-sky-200 rounded-xl space-y-3.5">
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

            {form.siblingFollowUpStatus !== 'tidak_ada' && (() => {
              const siblingProjection = estimateSiblingPsbProjection(
                form.siblingBirthYear
              );
              return (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Nama Lengkap Saudara/Adik *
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
                        Jenis Kelamin (L/P)
                      </label>
                      <select
                        value={form.siblingGender}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            siblingGender: e.target.value as SiblingGender,
                          })
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="">Pilih L / P (Opsional)</option>
                        <option value="L">Laki-laki (L)</option>
                        <option value="P">Perempuan (P)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Tahun Lahir (4 Digit) *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        required
                        value={form.siblingBirthYear}
                        onChange={(e) => {
                          const nextDigits = e.target.value
                            .replace(/\D/g, '')
                            .slice(0, 4);
                          setForm((prev) => {
                            const prevProj = estimateSiblingPsbProjection(
                              prev.siblingBirthYear
                            );
                            const nextProj =
                              estimateSiblingPsbProjection(nextDigits);
                            const shouldAutoSyncTarget =
                              !prev.siblingTargetYear.trim() ||
                              (prevProj &&
                                prev.siblingTargetYear ===
                                  prevProj.defaultTargetYear);
                            return {
                              ...prev,
                              siblingBirthYear: nextDigits,
                              siblingTargetYear: shouldAutoSyncTarget
                                ? nextProj?.defaultTargetYear || ''
                                : prev.siblingTargetYear,
                            };
                          });
                        }}
                        placeholder="Contoh: 2016"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-mono tabular-nums"
                      />
                    </div>
                  </div>

                  {/* Estimasi Otomatis TA Follow-Up PSB */}
                  <div className="p-3 bg-white border border-sky-200 rounded-lg space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-sky-900">
                      Estimasi Otomatis Tahun Ajaran (TA) Follow-Up PSB
                    </div>
                    {siblingProjection ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2.5 py-1 text-xs font-mono font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-md tabular-nums">
                          {siblingProjection.smpBadgeLabel}
                        </span>
                        <span className="inline-flex items-center px-2.5 py-1 text-xs font-mono font-bold bg-indigo-50 text-indigo-900 border border-indigo-200 rounded-md tabular-nums">
                          {siblingProjection.smaBadgeLabel}
                        </span>
                        {siblingProjection.isBelowSmpAge &&
                          siblingProjection.estimatedSdGradeLabel && (
                            <span className="inline-flex items-center px-2.5 py-1 text-xs font-medium bg-amber-50 text-amber-900 border border-amber-200 rounded-md">
                              {siblingProjection.estimatedSdGradeLabel}
                            </span>
                          )}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">
                        {form.siblingBirthYear.trim().length > 0
                          ? 'Lengkapi 4 digit tahun lahir (misal: 2016) untuk menghitung otomatis TA PSB SMP & SMA.'
                          : 'Isi 4 digit Tahun Lahir adik dari Kartu Keluarga (KK) agar Siap PSB SMP (Tahun Lahir + 12) dan SMA (Tahun Lahir + 15) terhitung otomatis.'}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Catatan / Kelas Saat Ini (Opsional)
                      </label>
                      <input
                        type="text"
                        value={form.siblingEducationLevel}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            siblingEducationLevel: e.target.value,
                          })
                        }
                        placeholder="Opsional, misal: Kelas 4 SD / TK B (boleh kosong)"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Catatan Follow Up PSB (Opsional)
                      </label>
                      <input
                        type="text"
                        value={form.siblingNotes}
                        onChange={(e) =>
                          setForm({ ...form, siblingNotes: e.target.value })
                        }
                        placeholder="Contoh: Minat masuk SMP IT, tawarkan promo saudara kandung."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>
                </div>
              );
            })()}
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
