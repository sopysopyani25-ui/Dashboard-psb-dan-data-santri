import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  Info,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import {
  isPairedCyclePsbYear,
  isPairedCycleSantriYear,
  shiftAcademicYear,
  sortAcademicYears,
} from '../services/academicYearService';
import { Applicant, DEFAULT_ACADEMIC_YEAR } from '../types/psb';
import { ActiveStudent, Alumni } from '../types/santri';
import {
  buildPromotionPlan,
  deriveGraduationYear,
  PromotionPlan,
} from '../utils/promotionPlanner';

interface GradePromotionModalProps {
  open: boolean;
  availableYears: string[];
  defaultSantriYear: string;
  defaultPsbYear: string;
  allStudents: ActiveStudent[];
  allApplicants: Applicant[];
  allAlumni: Alumni[];
  onClose: () => void;
  onExecute: (
    plan: PromotionPlan,
    meta: {
      targetSantriYear: string;
      advancePsbYearTo: string | null;
    }
  ) => Promise<{
    promotedCount: number;
    graduatedCount: number;
    importedPsbCount: number;
  }>;
}

export function GradePromotionModal({
  open,
  availableYears,
  defaultSantriYear,
  defaultPsbYear,
  allStudents,
  allApplicants,
  allAlumni,
  onClose,
  onExecute,
}: GradePromotionModalProps) {
  const safeDefaultSource =
    defaultSantriYear === 'ALL'
      ? allStudents[0]?.academicYear || DEFAULT_ACADEMIC_YEAR
      : defaultSantriYear;
  const safeDefaultTarget = shiftAcademicYear(safeDefaultSource, 1);
  const safeDefaultPsb =
    defaultPsbYear === 'ALL' ? safeDefaultTarget : safeDefaultTarget;

  const [sourceYear, setSourceYear] = useState(safeDefaultSource);
  const [targetYear, setTargetYear] = useState(safeDefaultTarget);
  const [psbSourceYear, setPsbSourceYear] = useState(safeDefaultPsb);
  const [promoteContinuing, setPromoteContinuing] = useState(true);
  const [graduateGrade12, setGraduateGrade12] = useState(true);
  const [graduateGrade9, setGraduateGrade9] = useState(true);
  const [importAcceptedPsb, setImportAcceptedPsb] = useState(
    isPairedCyclePsbYear(safeDefaultPsb)
  );
  const [advanceGlobalPsbYear, setAdvanceGlobalPsbYear] = useState(
    isPairedCycleSantriYear(safeDefaultTarget)
  );

  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultNotice, setResultNotice] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const src =
        defaultSantriYear === 'ALL'
          ? allStudents[0]?.academicYear || DEFAULT_ACADEMIC_YEAR
          : defaultSantriYear;
      const tgt = shiftAcademicYear(src, 1);
      const canImport = isPairedCyclePsbYear(tgt);
      const canAdvance = isPairedCycleSantriYear(tgt);
      setSourceYear(src);
      setTargetYear(tgt);
      setPsbSourceYear(tgt);
      setPromoteContinuing(true);
      setGraduateGrade12(true);
      setGraduateGrade9(true);
      setImportAcceptedPsb(canImport);
      setAdvanceGlobalPsbYear(canAdvance);
      setError(null);
      setResultNotice(null);
    }
  }, [open, defaultSantriYear, defaultPsbYear, allStudents]);

  const canImportSelectedPsb = isPairedCyclePsbYear(psbSourceYear);
  const canAdvanceToPairedPsb = isPairedCycleSantriYear(targetYear);

  useEffect(() => {
    if (!canImportSelectedPsb && importAcceptedPsb) {
      setImportAcceptedPsb(false);
    }
  }, [canImportSelectedPsb, importAcceptedPsb]);

  useEffect(() => {
    if (!canAdvanceToPairedPsb && advanceGlobalPsbYear) {
      setAdvanceGlobalPsbYear(false);
    }
  }, [canAdvanceToPairedPsb, advanceGlobalPsbYear]);

  const yearChoices = useMemo(() => {
    return sortAcademicYears([
      ...availableYears,
      sourceYear,
      targetYear,
      shiftAcademicYear(targetYear, 1),
      psbSourceYear,
    ]);
  }, [availableYears, sourceYear, targetYear, psbSourceYear]);

  const plan = useMemo(() => {
    return buildPromotionPlan(
      {
        sourceAcademicYear: sourceYear,
        targetAcademicYear: targetYear,
        psbSourceAcademicYear: psbSourceYear,
        promoteContinuingGrades: promoteContinuing,
        graduateGrade12,
        graduateGrade9,
        importAcceptedPsb: canImportSelectedPsb && importAcceptedPsb,
      },
      allStudents,
      allApplicants,
      allAlumni
    );
  }, [
    sourceYear,
    targetYear,
    psbSourceYear,
    promoteContinuing,
    graduateGrade12,
    graduateGrade9,
    canImportSelectedPsb,
    importAcceptedPsb,
    allStudents,
    allApplicants,
    allAlumni,
  ]);

  if (!open) return null;

  const totalWrites =
    plan.promotedStudents.length +
    plan.graduatedAlumni.length +
    plan.importedFromPsb.length;

  const nextPsbYear = shiftAcademicYear(targetYear, 1);

  const grade12Count = plan.graduatedAlumni.filter(
    (g) => g.fromGrade === 'Kelas 12'
  ).length;
  const grade9Count = plan.graduatedAlumni.filter(
    (g) => g.fromGrade === 'Kelas 9'
  ).length;
  const psbSmpCount = plan.importedFromPsb.filter(
    (p) => p.payload.unitLevel === 'SMP IT'
  ).length;
  const psbSmaCount = plan.importedFromPsb.filter(
    (p) => p.payload.unitLevel === 'SMA IT'
  ).length;

  const handleRun = async () => {
    if (sourceYear === targetYear && promoteContinuing) {
      setError('TA Asal dan TA Tujuan tidak boleh sama untuk kenaikan kelas.');
      return;
    }
    if (totalWrites === 0) {
      setError('Tidak ada data baru untuk diproses (atau sudah terdata di TA Tujuan).');
      return;
    }
    setRunning(true);
    setError(null);
    setResultNotice(null);
    try {
      const res = await onExecute(plan, {
        targetSantriYear: targetYear,
        advancePsbYearTo:
          canAdvanceToPairedPsb && advanceGlobalPsbYear ? nextPsbYear : null,
      });
      setResultNotice(
        `Berhasil memproses ${res.promotedCount} santri naik kelas, ${res.graduatedCount} lulusan ke Data Alumni, dan ${res.importedPsbCount} santri baru dari PSB Diterima ke TA ${targetYear}.`
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Gagal menjalankan proses kenaikan kelas.'
      );
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Proses Naik Kelas, Lulus ke Alumni &amp; Impor PSB Diterima
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mulai Santri TA 2026/2027 ↔ PSB TA 2027/2028 seterusnya, naik kelas otomatis beriringan dengan impor PSB Diterima (+1 TA)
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

        <div className="p-6 overflow-y-auto space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}
          {resultNotice && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Proses Selesai</div>
                <div className="mt-0.5">{resultNotice}</div>
              </div>
            </div>
          )}

          {!canImportSelectedPsb && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <span className="font-bold text-slate-900">
                  Mode Basis Data ({psbSourceYear}):
                </span>{' '}
                Data PSB TA 2025/2026 dan 2026/2027 hanya untuk pendataan basis data dan tidak memengaruhi Data Santri TA 2024/2025 maupun 2025/2026. Impor PSB Diterima aktif otomatis mulai dari{' '}
                <span className="font-mono font-semibold text-teal-800">
                  PSB TA 2027/2028
                </span>{' '}
                ke Santri TA 2027/2028 dan seterusnya.
              </div>
            </div>
          )}

          {/* Tahun Ajaran Mapping */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                1. TA Santri Asal
              </label>
              <select
                value={sourceYear}
                onChange={(e) => {
                  const src = e.target.value;
                  const tgt = shiftAcademicYear(src, 1);
                  setSourceYear(src);
                  setTargetYear(tgt);
                  setPsbSourceYear(tgt);
                  setImportAcceptedPsb(isPairedCyclePsbYear(tgt));
                  setAdvanceGlobalPsbYear(isPairedCycleSantriYear(tgt));
                }}
                className="w-full px-3 py-2 text-sm font-mono font-bold border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-sky-700"
              >
                {yearChoices.map((yr) => (
                  <option key={yr} value={yr}>
                    TA {yr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                2. TA Santri Tujuan
              </label>
              <select
                value={targetYear}
                onChange={(e) => {
                  const tgt = e.target.value;
                  setTargetYear(tgt);
                  setPsbSourceYear(tgt);
                  setImportAcceptedPsb(isPairedCyclePsbYear(tgt));
                  setAdvanceGlobalPsbYear(isPairedCycleSantriYear(tgt));
                }}
                className="w-full px-3 py-2 text-sm font-mono font-bold border border-sky-300 rounded-lg bg-white text-sky-900 focus:outline-none focus:border-sky-700"
              >
                {yearChoices.map((yr) => (
                  <option key={yr} value={yr}>
                    TA {yr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                3. Sumber PSB (Diterima)
              </label>
              <select
                value={psbSourceYear}
                onChange={(e) => {
                  const nextPsb = e.target.value;
                  setPsbSourceYear(nextPsb);
                  setImportAcceptedPsb(isPairedCyclePsbYear(nextPsb));
                }}
                className="w-full px-3 py-2 text-sm font-mono font-bold border border-teal-300 rounded-lg bg-white text-teal-900 focus:outline-none focus:border-teal-700"
              >
                {yearChoices.map((yr) => (
                  <option key={yr} value={yr}>
                    PSB TA {yr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Options Checkboxes */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wide text-slate-700">
              Komponen Proses Otomatis
            </div>

            <label className="flex items-start gap-3 p-3 bg-white border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={promoteContinuing}
                onChange={(e) => setPromoteContinuing(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-sky-700"
              />
              <div className="flex-1 text-xs">
                <div className="font-bold text-slate-900">
                  Naik Kelas Otomatis (Kelas 7 → 8, 8 → 9, 10 → 11, 11 → 12)
                </div>
                <div className="text-slate-500 mt-0.5">
                  Menyalin data santri TA {sourceYear} ke TA {targetYear} dengan tingkat kelas berikutnya serta menjaga data wali, asrama &amp; saudara kandung.
                </div>
              </div>
              <span className="font-mono font-bold text-xs px-2 py-0.5 bg-sky-100 text-sky-900 rounded">
                {plan.promotedStudents.length} santri
              </span>
            </label>

            <label className="flex items-start gap-3 p-3 bg-white border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={graduateGrade12}
                onChange={(e) => setGraduateGrade12(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-amber-700"
              />
              <div className="flex-1 text-xs">
                <div className="font-bold text-slate-900">
                  Luluskan Kelas 12 SMA IT ke Data Alumni (Angkatan {deriveGraduationYear(sourceYear)})
                </div>
                <div className="text-slate-500 mt-0.5">
                  Santri Kelas 12 dari TA {sourceYear} otomatis tercatat di tab Data Alumni.
                </div>
              </div>
              <span className="font-mono font-bold text-xs px-2 py-0.5 bg-amber-100 text-amber-900 rounded">
                {grade12Count} alumni
              </span>
            </label>

            <label className="flex items-start gap-3 p-3 bg-white border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={graduateGrade9}
                onChange={(e) => setGraduateGrade9(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-amber-700"
              />
              <div className="flex-1 text-xs">
                <div className="font-bold text-slate-900">
                  Catat Lulusan Kelas 9 SMP IT ke Data Alumni SMP IT (Angkatan {deriveGraduationYear(sourceYear)})
                </div>
                <div className="text-slate-500 mt-0.5">
                  Mencatat kelulusan jenjang SMP IT; yang lanjut via PSB Internal tetap masuk Kelas 10 SMA IT bila opsi impor diaktifkan.
                </div>
              </div>
              <span className="font-mono font-bold text-xs px-2 py-0.5 bg-amber-100 text-amber-900 rounded">
                {grade9Count} alumni
              </span>
            </label>

            <label
              className={`flex items-start gap-3 p-3 border rounded-lg ${
                canImportSelectedPsb
                  ? 'bg-white border-slate-200 cursor-pointer hover:bg-slate-50'
                  : 'bg-slate-50 border-slate-200 opacity-70 cursor-not-allowed'
              }`}
            >
              <input
                type="checkbox"
                disabled={!canImportSelectedPsb}
                checked={canImportSelectedPsb && importAcceptedPsb}
                onChange={(e) => setImportAcceptedPsb(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-teal-700 disabled:opacity-50"
              />
              <div className="flex-1 text-xs">
                <div className="font-bold text-slate-900">
                  Impor Pendaftar PSB TA {psbSourceYear} Berstatus &quot;Diterima&quot; ke TA {targetYear}
                </div>
                <div className="text-slate-500 mt-0.5">
                  {canImportSelectedPsb ? (
                    <>
                      Eksternal SMP → <span className="font-semibold">Kelas 7 SMP IT</span> ({psbSmpCount}) · Internal &amp; Eksternal SMA → <span className="font-semibold">Kelas 10 SMA IT</span> ({psbSmaCount}).
                    </>
                  ) : (
                    'Dinonaktifkan karena PSB TA 2025/2026 & 2026/2027 hanya untuk basis data terpisah.'
                  )}
                </div>
              </div>
              <span className="font-mono font-bold text-xs px-2 py-0.5 bg-teal-100 text-teal-900 rounded">
                {plan.importedFromPsb.length} baru
              </span>
            </label>

            {canAdvanceToPairedPsb && (
              <label className="flex items-start gap-3 p-3 bg-teal-50/70 border border-teal-200 rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  checked={advanceGlobalPsbYear}
                  onChange={(e) => setAdvanceGlobalPsbYear(e.target.checked)}
                  className="mt-0.5 rounded border-teal-400 text-teal-700"
                />
                <div className="flex-1 text-xs text-teal-950">
                  <div className="font-bold">
                    Otomatis Aktifkan PSB TA {nextPsbYear} (Beriringan dengan Santri Aktif TA {targetYear})
                  </div>
                  <div className="text-teal-800 mt-0.5">
                    Menjaga agar TA PSB selalu berjalan +1 tahun lebih cepat mulai dari Santri TA 2026/2027 seterusnya.
                  </div>
                </div>
              </label>
            )}
          </div>

          {/* Summary Box */}
          <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3">
              <Users className="w-5 h-5 text-sky-400 shrink-0" />
              <div>
                <div className="font-bold">
                  Ringkasan Eksekusi ({totalWrites} data akan dibuat)
                </div>
                <div className="text-slate-300 mt-0.5 font-mono">
                  Naik Kelas: {plan.promotedStudents.length} · Alumni: {plan.graduatedAlumni.length} · Impor PSB: {plan.importedFromPsb.length}
                </div>
                {(plan.skippedStudentsCount > 0 ||
                  plan.skippedAlumniCount > 0 ||
                  plan.skippedPsbCount > 0) && (
                  <div className="text-amber-300 text-[11px] mt-0.5">
                    Sudah ada di TA tujuan / alumni (otomatis dilewati agar tidak ganda):{' '}
                    {plan.skippedStudentsCount +
                      plan.skippedAlumniCount +
                      plan.skippedPsbCount}{' '}
                    data
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 font-mono text-sky-300 font-bold">
              <GraduationCap className="w-4 h-4" />
              <span>TA {sourceYear}</span>
              <ArrowRight className="w-3.5 h-3.5" />
              <span>TA {targetYear}</span>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-3 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            disabled={running || totalWrites === 0}
            onClick={handleRun}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${running ? 'animate-spin' : ''}`} />
            <span>
              {running
                ? 'Memproses Data...'
                : `Jalankan Sekarang (${totalWrites} Data)`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
