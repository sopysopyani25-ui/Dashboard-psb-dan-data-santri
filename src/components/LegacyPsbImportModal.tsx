import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Info,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { Applicant, isTransferApplicant } from '../types/psb';
import { ActiveStudent } from '../types/santri';
import {
  buildLegacyPsbToSantriPlan,
  LegacyGradeMode,
  LegacyPsbImportPlan,
  LegacySmaGradeMode,
} from '../utils/promotionPlanner';

interface LegacyPsbImportModalProps {
  open: boolean;
  allApplicants: Applicant[];
  allStudents: ActiveStudent[];
  onClose: () => void;
  onExecute: (plan: LegacyPsbImportPlan) => Promise<{
    importedCount: number;
    yearsPopulated: string[];
  }>;
  onGoToSantriYear?: (academicYear: string) => void;
}

const SMP_GRADE_MODE_OPTIONS: Array<{ value: LegacyGradeMode; label: string }> = [
  { value: 'auto', label: 'Sesuai Data (7 / Pindahan 8–9)' },
  { value: 'Kelas 7', label: 'Kelas 7' },
  { value: 'Kelas 8', label: 'Kelas 8' },
  { value: 'Kelas 9', label: 'Kelas 9' },
];

const SMA_GRADE_MODE_OPTIONS: Array<{ value: LegacySmaGradeMode; label: string }> = [
  { value: 'auto', label: 'Sesuai Data (10 / Pindahan 11–12)' },
  { value: 'Kelas 10', label: 'Kelas 10' },
  { value: 'Kelas 11', label: 'Kelas 11' },
  { value: 'Kelas 12', label: 'Kelas 12' },
];

export function LegacyPsbImportModal({
  open,
  allApplicants,
  allStudents,
  onClose,
  onExecute,
  onGoToSantriYear,
}: LegacyPsbImportModalProps) {
  const [gradeOverrideByYear, setGradeOverrideByYear] = useState<
    Record<string, LegacyGradeMode>
  >({});
  const [smaGradeOverrideByYear, setSmaGradeOverrideByYear] = useState<
    Record<string, LegacySmaGradeMode>
  >({});
  const [includeSma, setIncludeSma] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    importedCount: number;
    yearsPopulated: string[];
  } | null>(null);

  useEffect(() => {
    if (open) {
      setGradeOverrideByYear({});
      setSmaGradeOverrideByYear({});
      setIncludeSma(true);
      setError(null);
      setResult(null);
    }
  }, [open]);

  const plan = useMemo(
    () =>
      buildLegacyPsbToSantriPlan(allApplicants, allStudents, {
        smpGradeOverrideByYear: gradeOverrideByYear,
        smaGradeOverrideByYear,
        includeSma,
      }),
    [allApplicants, allStudents, gradeOverrideByYear, smaGradeOverrideByYear, includeSma]
  );

  // Hitung jumlah SMA IT yang tersedia di TA <= 2026/2027 meskipun toggle sedang off.
  const baseSmaExcluded = useMemo(
    () =>
      buildLegacyPsbToSantriPlan(allApplicants, allStudents, {
        includeSma: false,
      }).excludedSmaCount,
    [allApplicants, allStudents]
  );

  if (!open) return null;

  const handleRun = async () => {
    if (plan.items.length === 0) {
      setError(
        'Tidak ada pendaftar baru dari TA 2026/2027 ke bawah yang perlu dipindahkan.'
      );
      return;
    }
    setRunning(true);
    setError(null);
    setResult(null);
    try {
      const res = await onExecute(plan);
      setResult(res);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Gagal memindahkan data ke Santri Aktif.'
      );
    } finally {
      setRunning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
      onClick={() => !running && onClose()}
    >
      <div
        className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Pindahkan PSB Diterima (TA ≤ 2026/2027) ke Santri Aktif
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Setiap santri masuk otomatis ke <strong className="text-slate-700">TA yang sama</strong> sesuai jenjang: SMP IT (Kelas 7–9) &amp; SMA IT (Kelas 10–12). Data PSB TA 2027/2028 ke atas tidak dibawa.
            </p>
          </div>
          <button
            type="button"
            onClick={() => !running && onClose()}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}

          {result ? (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3">
              <div className="flex items-start gap-2.5 text-emerald-950">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs leading-relaxed">
                  <div className="font-bold text-sm">
                    Pemindahan Selesai
                  </div>
                  <p>
                    Berhasil memindahkan{' '}
                    <strong className="font-mono">{result.importedCount}</strong>{' '}
                    santri berstatus <strong>Diterima</strong> ke Data Santri Aktif pada TA:{' '}
                    <strong className="font-mono">
                      {result.yearsPopulated.join(', ')}
                    </strong>
                    . Data PSB asli tetap utuh dan data PSB TA 2027/2028 ke atas tidak ikut dipindahkan.
                  </p>
                </div>
              </div>
              {onGoToSantriYear && result.yearsPopulated.length > 0 && (
                <div className="flex flex-wrap gap-2 pl-7">
                  {result.yearsPopulated.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => {
                        onGoToSantriYear(yr);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 cursor-pointer"
                    >
                      <span>Lihat Santri TA {yr}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Strict Exclusion Notice */}
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-950 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <strong>Batas Tahun Otomatis Aktif:</strong> Hanya memproses pendaftar berstatus <strong>Diterima</strong> dari <strong>TA 2026/2027 dan sebelumnya</strong>. Sebanyak{' '}
                  <strong className="font-mono">{plan.excludedFutureCount}</strong> data PSB TA 2027/2028 ke atas otomatis dikecualikan.
                </div>
              </div>

              {/* Summary KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="p-3 bg-sky-50 border border-sky-200 rounded-lg">
                  <div className="text-[11px] font-semibold uppercase text-sky-800">
                    Siap Dipindahkan
                  </div>
                  <div className="text-xl font-bold font-mono tabular-nums text-sky-950 mt-0.5">
                    {plan.items.length}
                  </div>
                  <div className="text-[11px] text-sky-700">
                    Masuk ke TA yang sama
                  </div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-[11px] font-semibold uppercase text-slate-600">
                    Sudah Ada (Dilewati)
                  </div>
                  <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    {plan.skippedExistingCount}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Aman, tidak duplikat
                  </div>
                </div>
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <div className="text-[11px] font-semibold uppercase text-amber-800">
                    TA ≥ 2027/2028
                  </div>
                  <div className="text-xl font-bold font-mono tabular-nums text-amber-950 mt-0.5">
                    {plan.excludedFutureCount}
                  </div>
                  <div className="text-[11px] text-amber-800">
                    Otomatis dikecualikan
                  </div>
                </div>
              </div>

              {/* Optional SMA toggle (default ON) */}
              {baseSmaExcluded > 0 && (
                <label className="flex items-start gap-2.5 p-3 bg-sky-50/70 border border-sky-200 rounded-lg text-xs text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeSma}
                    onChange={(e) => setIncludeSma(e.target.checked)}
                    className="mt-0.5 rounded border-sky-400 text-sky-700"
                  />
                  <span>
                    Sertakan <strong>{baseSmaExcluded}</strong> pendaftar{' '}
                    <strong>SMA IT</strong> (Internal &amp; Eksternal, Kelas 10–12) dari TA ≤ 2026/2027.
                  </span>
                </label>
              )}

              {/* Per-TA Breakdown & Grade Selector */}
              {plan.byYear.length > 0 ? (
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-700">
                    Rincian per Tahun Ajaran &amp; Penempatan Kelas SMP / SMA
                  </div>
                  <div className="divide-y divide-slate-100">
                    {plan.byYear.map((row) => (
                      <div
                        key={row.academicYear}
                        className="px-3.5 py-2.5 flex flex-col gap-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="font-bold font-mono text-slate-900">
                              TA {row.academicYear}
                            </div>
                            <div className="text-slate-600 tabular-nums">
                              {row.readyCount} baru
                              {row.skippedCount > 0
                                ? ` · ${row.skippedCount} sudah ada`
                                : ''}
                              {Object.keys(row.gradeCounts).length > 0
                                ? ` (${Object.entries(row.gradeCounts)
                                    .sort(([a], [b]) => a.localeCompare(b))
                                    .map(([g, c]) => `${g}: ${c}`)
                                    .join(', ')})`
                                : ''}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {(row.smpCount > 0 || row.smaCount === 0) && (
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] text-slate-500">
                                  SMP:
                                </span>
                                <select
                                  aria-label={`Penempatan kelas SMP TA ${row.academicYear}`}
                                  value={gradeOverrideByYear[row.academicYear] || 'auto'}
                                  onChange={(e) =>
                                    setGradeOverrideByYear((prev) => ({
                                      ...prev,
                                      [row.academicYear]: e.target.value as LegacyGradeMode,
                                    }))
                                  }
                                  className="bg-white border border-slate-300 rounded-md px-2 py-1 text-xs font-medium text-slate-800 focus:outline-none focus:border-teal-700 cursor-pointer"
                                >
                                  {SMP_GRADE_MODE_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                            {includeSma && row.smaCount > 0 && (
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] text-slate-500">
                                  SMA:
                                </span>
                                <select
                                  aria-label={`Penempatan kelas SMA TA ${row.academicYear}`}
                                  value={smaGradeOverrideByYear[row.academicYear] || 'auto'}
                                  onChange={(e) =>
                                    setSmaGradeOverrideByYear((prev) => ({
                                      ...prev,
                                      [row.academicYear]: e.target.value as LegacySmaGradeMode,
                                    }))
                                  }
                                  className="bg-white border border-slate-300 rounded-md px-2 py-1 text-xs font-medium text-slate-800 focus:outline-none focus:border-sky-700 cursor-pointer"
                                >
                                  {SMA_GRADE_MODE_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-6 bg-slate-50 border border-slate-200 rounded-lg text-center text-xs text-slate-600 space-y-1">
                  <Info className="w-5 h-5 text-slate-400 mx-auto" />
                  <p className="font-semibold text-slate-800">
                    Tidak ada pendaftar PSB Diterima di TA ≤ 2026/2027 yang belum dipindahkan.
                  </p>
                </div>
              )}

              {/* Preview List */}
              {plan.items.length > 0 && (
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-slate-700">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-teal-700" />
                      Pratinjau Santri ({plan.items.length})
                    </span>
                    <span className="text-slate-500 font-normal normal-case">
                      Data PSB asli tidak dihapus
                    </span>
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                    {plan.items.map(({ applicant, targetAcademicYear, payload }, idx) => (
                      <div
                        key={applicant.id}
                        className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/70"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">
                            <span className="font-mono text-slate-400 mr-1.5">
                              {idx + 1}.
                            </span>
                            {payload.fullName}
                          </div>
                          <div className="text-[11px] text-slate-500 pl-5 truncate">
                            {payload.unitLevel} · {payload.gender}
                            {isTransferApplicant(applicant) ? ' · Pindahan' : ''}
                            {payload.originSchool ? ` · ${payload.originSchool}` : ''}
                          </div>
                        </div>
                        <div className="text-right shrink-0 font-mono tabular-nums">
                          <div className="text-[11px] font-bold text-teal-800">
                            {payload.gradeLevel}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            TA {targetAcademicYear}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={running}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
          >
            {result ? 'Tutup' : 'Batal'}
          </button>
          {!result && (
            <button
              type="button"
              onClick={handleRun}
              disabled={running || plan.items.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
            >
              <span>
                {running
                  ? 'Memindahkan...'
                  : `Pindahkan ${plan.items.length} Santri ke Santri Aktif`}
              </span>
              {!running && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
