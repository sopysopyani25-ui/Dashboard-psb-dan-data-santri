import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { DEFAULT_ACADEMIC_YEAR, Gender, TargetLevel } from '../types/psb';
import {
  ActiveStudent,
  ActiveStudentFormInput,
  GradeLevel,
  PROGRAM_TRACK_OPTIONS,
  SMA_GRADES,
  SMP_GRADES,
  STUDENT_STATUS_LABELS,
  StudentStatus,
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
      guardianName: editing.guardianName,
      guardianPhone: editing.guardianPhone,
      programTrack: editing.programTrack,
      studentStatus: editing.studentStatus,
      notes: editing.notes,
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
    guardianName: '',
    guardianPhone: '',
    programTrack: 'Reguler Boarding',
    studentStatus: 'aktif',
    notes: '',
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
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(buildInitial(editingStudent, defaultUnit, defaultAcademicYear));
      setError(null);
    }
  }, [open, editingStudent, defaultUnit, defaultAcademicYear]);

  if (!open) return null;

  const gradeOptions: GradeLevel[] =
    form.unitLevel === 'SMP IT' ? SMP_GRADES : SMA_GRADES;

  const yearChoices = Array.from(
    new Set([
      ...availableYears,
      form.academicYear || DEFAULT_ACADEMIC_YEAR,
    ])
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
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
                onChange={(e) => handleUnitChange(e.target.value as TargetLevel)}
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
                Program Pembinaan
              </label>
              <select
                value={form.programTrack}
                onChange={(e) =>
                  setForm({ ...form, programTrack: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {PROGRAM_TRACK_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status Santri
              </label>
              <select
                value={form.studentStatus}
                onChange={(e) =>
                  setForm({
                    ...form,
                    studentStatus: e.target.value as StudentStatus,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {Object.entries(STUDENT_STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Akademik / Asrama / Mutasi
              </label>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Opsional: capaian tahfidz, izin pulang, dll."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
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
