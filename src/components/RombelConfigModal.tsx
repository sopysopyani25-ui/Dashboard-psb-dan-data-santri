import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Users, X } from 'lucide-react';
import { Gender } from '../types/psb';
import {
  ActiveStudent,
  ALL_GRADES,
  GradeLevel,
  SMA_GRADES,
  SMP_GRADES,
} from '../types/santri';
import {
  doesStudentMatchRombel,
  formatRombelLabel,
  getGradeNumber,
  getNextRombelLetter,
  getRombelsForGrade,
  isUnassignedRombel,
  RombelConfig,
  RombelDefinition,
} from '../services/rombelService';

interface RombelConfigModalProps {
  open: boolean;
  academicYear: string;
  config: RombelConfig;
  students: ActiveStudent[];
  onClose: () => void;
  onSave: (nextConfig: RombelConfig) => Promise<void>;
}

export function RombelConfigModal({
  open,
  academicYear,
  config,
  students,
  onClose,
  onSave,
}: RombelConfigModalProps) {
  const [unitTab, setUnitTab] = useState<'SMP IT' | 'SMA IT'>('SMP IT');
  const [draft, setDraft] = useState<Partial<Record<GradeLevel, RombelDefinition[]>>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const nextDraft: Partial<Record<GradeLevel, RombelDefinition[]>> = {};
      for (const grade of ALL_GRADES) {
        nextDraft[grade] = getRombelsForGrade(config, academicYear, grade).map(
          (r) => ({ ...r })
        );
      }
      setDraft(nextDraft);
      setError(null);
    }
  }, [open, config, academicYear]);

  const yearStudents = useMemo(
    () => students.filter((s) => s.academicYear === academicYear),
    [students, academicYear]
  );

  if (!open) return null;

  const visibleGrades = unitTab === 'SMP IT' ? SMP_GRADES : SMA_GRADES;

  const updateRombel = (
    grade: GradeLevel,
    index: number,
    patch: Partial<RombelDefinition>
  ) => {
    setDraft((prev) => {
      const current = [...(prev[grade] || [])];
      if (!current[index]) return prev;
      current[index] = { ...current[index], ...patch };
      return { ...prev, [grade]: current };
    });
  };

  const addRombel = (grade: GradeLevel, defaultGender: Gender = 'Putra') => {
    setDraft((prev) => {
      const current = [...(prev[grade] || [])];
      if (current.length >= 6) return prev;
      const num = getGradeNumber(grade);
      const letter = getNextRombelLetter(current);
      current.push({
        id: `${num}${letter}_${Date.now().toString(36)}`,
        name: `${num}${letter}`,
        gradeLevel: grade,
        gender: defaultGender,
      });
      return { ...prev, [grade]: current };
    });
  };

  const removeRombel = (grade: GradeLevel, index: number) => {
    setDraft((prev) => {
      const current = [...(prev[grade] || [])];
      if (current.length <= 1) return prev;
      current.splice(index, 1);
      return { ...prev, [grade]: current };
    });
  };

  const setRombelCount = (grade: GradeLevel, count: number) => {
    const num = getGradeNumber(grade);
    setDraft((prev) => {
      const current = [...(prev[grade] || [])];
      if (current.length === count) return prev;
      if (current.length > count) {
        return { ...prev, [grade]: current.slice(0, count) };
      }
      const next = [...current];
      while (next.length < count) {
        const letter = getNextRombelLetter(next);
        const gender: Gender =
          next.filter((r) => r.gender === 'Putri').length <
          next.filter((r) => r.gender === 'Putra').length
            ? 'Putri'
            : 'Putra';
        next.push({
          id: `${num}${letter}_${next.length}_${Date.now().toString(36)}`,
          name: `${num}${letter}`,
          gradeLevel: grade,
          gender,
        });
      }
      return { ...prev, [grade]: next };
    });
  };

  const handleSave = async () => {
    for (const grade of ALL_GRADES) {
      const list = draft[grade] || [];
      if (list.length === 0) {
        setError(`${grade} harus memiliki minimal 1 rombel.`);
        return;
      }
      const seen = new Set<string>();
      for (const item of list) {
        if (!item.name.trim()) {
          setError(`Nama rombel di ${grade} tidak boleh kosong.`);
          return;
        }
        const label = formatRombelLabel(item).toLowerCase();
        if (seen.has(label)) {
          setError(`Terdapat nama rombel ganda di ${grade}: ${formatRombelLabel(item)}.`);
          return;
        }
        seen.add(label);
      }
    }

    setSaving(true);
    setError(null);
    try {
      const nextConfig: RombelConfig = {
        byYear: {
          ...config.byYear,
          [academicYear]: draft,
        },
      };
      await onSave(nextConfig);
      onClose();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Gagal menyimpan pengaturan rombel.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      onClick={() => !saving && onClose()}
    >
      <div
        className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Kelola Rombel (TA {academicYear})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Atur 1–4 rombel (atau lebih) per tingkat kelas, dipisah khusus Ikhwan &amp; Akhwat.
            </p>
          </div>
          <button
            type="button"
            onClick={() => !saving && onClose()}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-4 pb-2 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="inline-flex bg-slate-100 border border-slate-200 rounded-lg p-1 text-xs font-semibold">
            {(['SMP IT', 'SMA IT'] as const).map((unit) => (
              <button
                key={unit}
                type="button"
                onClick={() => setUnitTab(unit)}
                className={`px-3.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                  unitTab === unit
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {unit === 'SMP IT' ? 'SMP IT (Kelas 7–9)' : 'SMA IT (Kelas 10–12)'}
              </button>
            ))}
          </div>
          <div className="text-[11px] text-slate-500">
            Menghapus rombel tidak menghapus data santri
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}

          {visibleGrades.map((grade) => {
            const rombels = draft[grade] || [];
            const gradeStudents = yearStudents.filter(
              (s) => s.gradeLevel === grade
            );
            const unassignedCount = gradeStudents.filter((s) =>
              isUnassignedRombel(s.className)
            ).length;

            return (
              <div
                key={grade}
                className="border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-bold text-slate-900">
                      {grade}
                    </span>
                    <span className="text-[11px] font-mono text-slate-600 tabular-nums">
                      {gradeStudents.length} santri
                      {unassignedCount > 0
                        ? ` · ${unassignedCount} belum dibagi`
                        : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 mr-1">
                      Jumlah:
                    </span>
                    {[1, 2, 3, 4].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setRombelCount(grade, cnt)}
                        className={`w-6 h-6 text-[11px] font-mono font-bold rounded border transition-colors cursor-pointer ${
                          rombels.length === cnt
                            ? 'bg-sky-700 text-white border-sky-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 space-y-2">
                  {rombels.map((rombel, idx) => {
                    const studentCount = gradeStudents.filter((s) =>
                      doesStudentMatchRombel(s, rombel)
                    ).length;
                    const labelPreview = formatRombelLabel(rombel);

                    return (
                      <div
                        key={rombel.id}
                        className="flex flex-wrap items-center gap-2 p-2 bg-slate-50/70 border border-slate-200/80 rounded-lg"
                      >
                        <input
                          type="text"
                          value={rombel.name}
                          onChange={(e) =>
                            updateRombel(grade, idx, { name: e.target.value })
                          }
                          placeholder={`${getGradeNumber(grade)}A`}
                          className="w-24 px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-md focus:outline-none focus:border-sky-700"
                        />
                        <select
                          aria-label={`Gender rombel ${rombel.name}`}
                          value={rombel.gender}
                          onChange={(e) =>
                            updateRombel(grade, idx, {
                              gender: e.target.value as Gender,
                            })
                          }
                          className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md focus:outline-none focus:border-sky-700 cursor-pointer"
                        >
                          <option value="Putra">Ikhwan (Putra)</option>
                          <option value="Putri">Akhwat (Putri)</option>
                        </select>

                        <span
                          className={`inline-flex items-center px-2.5 py-1 text-[11px] font-semibold rounded-md border ${
                            rombel.gender === 'Putra'
                              ? 'bg-sky-50 text-sky-900 border-sky-200'
                              : 'bg-teal-50 text-teal-900 border-teal-200'
                          }`}
                        >
                          {labelPreview}
                        </span>

                        <span className="inline-flex items-center gap-1 ml-auto text-xs font-mono tabular-nums text-slate-600">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          {studentCount}
                        </span>

                        <button
                          type="button"
                          onClick={() => removeRombel(grade, idx)}
                          disabled={rombels.length <= 1}
                          title="Hapus rombel"
                          className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() =>
                      addRombel(
                        grade,
                        rombels.filter((r) => r.gender === 'Putri').length <
                          rombels.filter((r) => r.gender === 'Putra').length
                          ? 'Putri'
                          : 'Putra'
                      )
                    }
                    disabled={rombels.length >= 6}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-sky-700 hover:bg-sky-50 rounded-md disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Rombel di {grade}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan Rombel'}
          </button>
        </div>
      </div>
    </div>
  );
}
