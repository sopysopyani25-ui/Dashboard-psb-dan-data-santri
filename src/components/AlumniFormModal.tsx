import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { formatFirestoreErrorForUi } from '../firebase';
import { DEFAULT_ACADEMIC_YEAR, Gender, TargetLevel } from '../types/psb';
import { Alumni, AlumniFormInput } from '../types/santri';
import { deriveGraduationYear } from '../utils/promotionPlanner';
import { validateAlumniInput } from '../utils/santriValidation';

interface AlumniFormModalProps {
  open: boolean;
  editingAlumni: Alumni | null;
  defaultUnit?: TargetLevel;
  availableYears: string[];
  defaultAcademicYear: string;
  onClose: () => void;
  onSubmit: (data: AlumniFormInput) => Promise<void>;
}

function buildDefaultAlumniForm(
  editing: Alumni | null,
  defaultAcademicYear: string,
  defaultUnit: TargetLevel = 'SMA IT'
): AlumniFormInput {
  if (editing) {
    return {
      graduationYear: editing.graduationYear,
      lastAcademicYear: editing.lastAcademicYear,
      nis: editing.nis,
      fullName: editing.fullName,
      gender: editing.gender,
      unitLevel: editing.unitLevel,
      lastClassName: editing.lastClassName,
      originRegion: editing.originRegion,
      guardianName: editing.guardianName,
      guardianPhone: editing.guardianPhone,
      nextDestination: editing.nextDestination,
      notes: editing.notes,
      sourceStudentId: editing.sourceStudentId,
    };
  }
  return {
    graduationYear: deriveGraduationYear(defaultAcademicYear),
    lastAcademicYear: defaultAcademicYear,
    nis: `UQ-AL-${Math.floor(1000 + Math.random() * 9000)}`,
    fullName: '',
    gender: 'Putra',
    unitLevel: defaultUnit,
    lastClassName: defaultUnit === 'SMP IT' ? '9A Ikhwan' : '12 IPA Ikhwan',
    originRegion: 'Kota Tasikmalaya',
    guardianName: '',
    guardianPhone: '',
    nextDestination: '',
    notes: '',
    sourceStudentId: '',
  };
}

export function AlumniFormModal({
  open,
  editingAlumni,
  defaultUnit = 'SMA IT',
  availableYears,
  defaultAcademicYear,
  onClose,
  onSubmit,
}: AlumniFormModalProps) {
  const [form, setForm] = useState<AlumniFormInput>(() =>
    buildDefaultAlumniForm(editingAlumni, defaultAcademicYear, defaultUnit)
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(
        buildDefaultAlumniForm(editingAlumni, defaultAcademicYear, defaultUnit)
      );
      setError(null);
    }
  }, [open, editingAlumni, defaultAcademicYear, defaultUnit]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateAlumniInput(form);
    if (err) {
      setError(err);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(form);
      onClose();
    } catch (e2) {
      setError(formatFirestoreErrorForUi(e2, 'Gagal menyimpan data alumni.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {editingAlumni
                ? `Edit Data — ${editingAlumni.fullName}`
                : defaultUnit === 'SMP IT'
                  ? 'Tambah Data Lulusan SMP IT'
                  : 'Tambah Data Alumni Pesantren'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Arsip Alumni SMA IT &amp; Lulusan SMP IT Ummul Quro Tasikmalaya
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tahun Lulus *
              </label>
              <input
                type="text"
                value={form.graduationYear}
                onChange={(e) =>
                  setForm({ ...form, graduationYear: e.target.value })
                }
                placeholder="2027"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-sky-700"
                required
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                TA Terakhir Saat Lulus *
              </label>
              <select
                value={form.lastAcademicYear}
                onChange={(e) => {
                  const yr = e.target.value;
                  setForm({
                    ...form,
                    lastAcademicYear: yr,
                    graduationYear: editingAlumni
                      ? form.graduationYear
                      : deriveGraduationYear(yr),
                  });
                }}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-sky-700 bg-white"
              >
                {Array.from(
                  new Set([
                    DEFAULT_ACADEMIC_YEAR,
                    ...availableYears,
                    form.lastAcademicYear,
                  ])
                ).map((yr) => (
                  <option key={yr} value={yr}>
                    TA {yr}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                NIS Alumni *
              </label>
              <input
                type="text"
                value={form.nis}
                onChange={(e) =>
                  setForm({ ...form, nis: e.target.value.toUpperCase() })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-sky-700"
                required
              />
            </div>

            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Lengkap Alumni *
              </label>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Nama sesuai ijazah"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-700"
                required
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Gender *
              </label>
              <select
                value={form.gender}
                onChange={(e) =>
                  setForm({ ...form, gender: e.target.value as Gender })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-700 bg-white"
              >
                <option value="Putra">Ikhwan (Putra)</option>
                <option value="Putri">Akhwat (Putri)</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Unit Kelulusan *
              </label>
              <select
                value={form.unitLevel}
                onChange={(e) =>
                  setForm({ ...form, unitLevel: e.target.value as TargetLevel })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-700 bg-white"
              >
                <option value="SMA IT">Alumni SMA IT</option>
                <option value="SMP IT">Lulusan SMP IT</option>
              </select>
            </div>

            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kelas Terakhir *
              </label>
              <input
                type="text"
                value={form.lastClassName}
                onChange={(e) =>
                  setForm({ ...form, lastClassName: e.target.value })
                }
                placeholder="Contoh: 12 IPA Akhwat / 9A Ikhwan"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-700"
                required
              />
            </div>

            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Daerah Asal *
              </label>
              <input
                type="text"
                value={form.originRegion}
                onChange={(e) =>
                  setForm({ ...form, originRegion: e.target.value })
                }
                placeholder="Contoh: Kota Tasikmalaya"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-700"
                required
              />
            </div>

            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Orang Tua / Wali *
              </label>
              <input
                type="text"
                value={form.guardianName}
                onChange={(e) =>
                  setForm({ ...form, guardianName: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-700"
                required
              />
            </div>

            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                No. WhatsApp Wali / Alumni *
              </label>
              <input
                type="text"
                value={form.guardianPhone}
                onChange={(e) =>
                  setForm({ ...form, guardianPhone: e.target.value })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-sky-700"
                required
              />
            </div>

            <div className="sm:col-span-12">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kelanjutan Studi / Aktivitas Setelah Lulus (Opsional)
              </label>
              <input
                type="text"
                value={form.nextDestination}
                onChange={(e) =>
                  setForm({ ...form, nextDestination: e.target.value })
                }
                placeholder="Contoh: Kuliah PTN / Lanjut SMA IT Ummul Quro / Pesantren Lanjutan"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-700"
              />
            </div>

            <div className="sm:col-span-12">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Catatan Tambahan (Opsional)
              </label>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Catatan prestasi, mahrom alumni, atau info kontak terbaru"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-sky-700"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 disabled:opacity-60 cursor-pointer"
            >
              {saving
                ? 'Menyimpan...'
                : editingAlumni
                  ? 'Simpan Perubahan'
                  : 'Simpan Data Alumni'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
