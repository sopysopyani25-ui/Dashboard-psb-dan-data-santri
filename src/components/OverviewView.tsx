import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Plus,
  SlidersHorizontal,
  UserPlus,
  X,
} from 'lucide-react';
import {
  loadQuotaTargetsForYear,
  PsbQuotaTargets,
  saveQuotaTargetsForYear,
} from '../services/quotaService';
import {
  getApplicantAnnualFeeBasis,
  loadTuTariffs,
  TuTariffConfig,
} from '../services/tuFinanceService';
import {
  ActiveView,
  Applicant,
  computeAnnualFeeSummary,
  computeReRegistrationDocsProgress,
  DEFAULT_ACADEMIC_YEAR,
  formatRupiah,
  getTransferBadgeLabel,
  LEAD_CATEGORY_LABELS,
  Lead,
  LeadCategory,
  RegistrationStatus,
} from '../types/psb';
import {
  SiblingProspectItem,
  SiblingProspectStatus,
  SiblingYearSummary,
} from '../utils/siblingProspects';
import { MonthlyRegistrationRecap } from './MonthlyRegistrationRecap';
import { QuotaTargetModal } from './QuotaTargetModal';
import { SiblingFollowUpSection } from './SiblingFollowUpSection';
import { PaymentStatusBadge, StatusLabel } from './StatusLabel';

interface OverviewViewProps {
  applicants: Applicant[];
  leads: Lead[];
  activeYear: string;
  availableYears: string[];
  otherYearSummaries?: Array<{
    year: string;
    applicantCount: number;
    leadCount: number;
  }>;
  loading: boolean;
  onNavigate: (view: ActiveView) => void;
  onSelectAcademicYear?: (year: string) => void;
  onOpenNewApplicant: (
    track?: 'internal_sma' | 'eksternal_smp' | 'eksternal_sma'
  ) => void;
  onOpenNewLead: () => void;
  siblingProspects?: SiblingProspectItem[];
  siblingYearSummaries?: SiblingYearSummary[];
  siblingAllYearsTotal?: number;
  unscheduledSiblingCount?: number;
  onChangeSiblingFollowUpStatus?: (
    item: SiblingProspectItem,
    status: SiblingProspectStatus
  ) => Promise<void>;
  onChangeActualGrade?: (
    item: SiblingProspectItem,
    grade: string
  ) => Promise<void>;
  onEnrollSibling?: (item: SiblingProspectItem) => void;
  quotaVersion?: number;
  onQuotaSaved?: () => void;
  masukBasis?: MasukBasis;
  hasTuAccess?: boolean;
  tuTariffs?: TuTariffConfig;
  readOnly?: boolean;
}

interface GenderSplit {
  putra: number;
  putri: number;
  total: number;
}

function countByGender(list: Applicant[]): GenderSplit {
  let putra = 0;
  let putri = 0;
  for (const item of list) {
    if (item.gender === 'Putra') putra += 1;
    else putri += 1;
  }
  return { putra, putri, total: putra + putri };
}

function formatPercent(part: number, whole: number): string {
  if (whole === 0) return '0.0%';
  return `${((part / whole) * 100).toFixed(1)}%`;
}

function calcShortage(target: number, current: number): {
  remaining: number;
  surplus: number;
  label: string;
  fulfilled: boolean;
} {
  const diff = target - current;
  if (diff <= 0) {
    const surplus = Math.abs(diff);
    return {
      remaining: 0,
      surplus,
      label: diff === 0 ? '0' : `+${surplus}`,
      fulfilled: true,
    };
  }
  return {
    remaining: diff,
    surplus: 0,
    label: `-${diff}`,
    fulfilled: false,
  };
}

function calcProgressWidth(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.min(100, Math.max(0, (part / whole) * 100));
}

function getApplicantRecencyMs(a: Applicant): number {
  if (a.updatedAt && typeof a.updatedAt.toMillis === 'function') {
    return a.updatedAt.toMillis();
  }
  if (a.createdAt && typeof a.createdAt.toMillis === 'function') {
    return a.createdAt.toMillis();
  }
  if (a.registrationDate && /^\d{4}-\d{2}-\d{2}$/.test(a.registrationDate)) {
    const ms = Date.parse(a.registrationDate);
    if (Number.isFinite(ms)) return ms;
  }
  return 0;
}

export const MASUK_BASIS_STORAGE_KEY = 'psb_masuk_basis_v2';
export type MasukBasis = 'exclude_ragu' | 'diterima_only';

export function loadMasukBasis(): MasukBasis {
  try {
    const val = localStorage.getItem(MASUK_BASIS_STORAGE_KEY);
    if (val === 'exclude_ragu' || val === 'diterima_only') return val;
  } catch {
    // ignore storage errors
  }
  return 'diterima_only';
}

const SUMMARY_ACCENT_STYLES = {
  teal: {
    bar: 'bg-teal-600',
    putraBar: 'bg-teal-600',
    putriBar: 'bg-emerald-600',
    percentText: 'text-teal-700',
  },
  sky: {
    bar: 'bg-sky-600',
    putraBar: 'bg-sky-600',
    putriBar: 'bg-cyan-600',
    percentText: 'text-sky-700',
  },
  indigo: {
    bar: 'bg-indigo-600',
    putraBar: 'bg-indigo-600',
    putriBar: 'bg-violet-600',
    percentText: 'text-indigo-700',
  },
} as const;

interface QuotaSummaryCardProps {
  title: string;
  subtitle: string;
  masukTotal: number;
  targetTotal: number;
  masukPutra: number;
  targetPutra: number;
  masukPutri: number;
  targetPutri: number;
  accent: keyof typeof SUMMARY_ACCENT_STYLES;
  footnote?: string;
}

function QuotaSummaryCard({
  title,
  subtitle,
  masukTotal,
  targetTotal,
  masukPutra,
  targetPutra,
  masukPutri,
  targetPutri,
  accent,
  footnote,
}: QuotaSummaryCardProps) {
  const styles = SUMMARY_ACCENT_STYLES[accent];
  const pctWidth = calcProgressWidth(masukTotal, targetTotal);
  const totalShortage = calcShortage(targetTotal, masukTotal);
  const putraShortage = calcShortage(targetPutra, masukPutra);
  const putriShortage = calcShortage(targetPutri, masukPutri);
  const putraWidth = calcProgressWidth(masukPutra, targetPutra);
  const putriWidth = calcProgressWidth(masukPutri, targetPutri);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-2.5 sm:px-3 sm:py-2.5 flex flex-col justify-between gap-1.5 min-w-0">
      <div className="space-y-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 leading-tight truncate">
              {title}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5 truncate">
              {subtitle}
            </p>
          </div>
          <div className="text-right shrink-0">
            <div
              className={`text-sm sm:text-base font-bold font-mono tabular-nums leading-none ${styles.percentText}`}
            >
              {formatPercent(masukTotal, targetTotal)}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">capaian</div>
          </div>
        </div>

        <div className="flex items-baseline gap-1 font-mono tabular-nums">
          <span className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 leading-none">
            {masukTotal}
          </span>
          <span className="text-xs sm:text-sm font-semibold text-slate-400">
            / {targetTotal}
          </span>
          <span className="text-[11px] font-sans font-medium text-slate-500 ml-0.5">
            santri
          </span>
        </div>

        <div className="space-y-0.5">
          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                totalShortage.fulfilled ? 'bg-emerald-600' : styles.bar
              }`}
              style={{ width: `${pctWidth}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-1.5 text-[11px]">
            <span
              className={`font-semibold tabular-nums truncate ${
                totalShortage.fulfilled ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {totalShortage.fulfilled
                ? totalShortage.surplus > 0
                  ? `Terpenuhi (+${totalShortage.surplus})`
                  : 'Target terpenuhi'
                : `Kurang ${totalShortage.remaining} santri`}
            </span>
            {footnote && (
              <span className="text-[10.5px] text-slate-500 tabular-nums shrink-0">
                {footnote}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-slate-100 pt-1.5 space-y-1">
        <div className="space-y-0.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-700 truncate">
              Putra (Ikhwan)
            </span>
            <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0">
              <span className="font-bold text-slate-900">
                {masukPutra}/{targetPutra}
              </span>
              <span
                className={`text-[10.5px] font-semibold ${
                  putraShortage.fulfilled ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {putraShortage.fulfilled
                  ? putraShortage.surplus > 0
                    ? `+${putraShortage.surplus}`
                    : 'Pas'
                  : `-${putraShortage.remaining}`}
              </span>
            </div>
          </div>
          <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                putraShortage.fulfilled ? 'bg-emerald-600' : styles.putraBar
              }`}
              style={{ width: `${putraWidth}%` }}
            />
          </div>
        </div>

        <div className="space-y-0.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-700 truncate">
              Putri (Akhwat)
            </span>
            <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0">
              <span className="font-bold text-slate-900">
                {masukPutri}/{targetPutri}
              </span>
              <span
                className={`text-[10.5px] font-semibold ${
                  putriShortage.fulfilled ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {putriShortage.fulfilled
                  ? putriShortage.surplus > 0
                    ? `+${putriShortage.surplus}`
                    : 'Pas'
                  : `-${putriShortage.remaining}`}
              </span>
            </div>
          </div>
          <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                putriShortage.fulfilled ? 'bg-emerald-600' : styles.putriBar
              }`}
              style={{ width: `${putriWidth}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function OverviewView({
  applicants,
  leads,
  activeYear,
  availableYears,
  otherYearSummaries = [],
  loading,
  onNavigate,
  onSelectAcademicYear,
  onOpenNewApplicant,
  onOpenNewLead,
  siblingProspects = [],
  siblingYearSummaries = [],
  siblingAllYearsTotal = 0,
  unscheduledSiblingCount = 0,
  onChangeSiblingFollowUpStatus,
  onChangeActualGrade,
  onEnrollSibling,
  quotaVersion = 0,
  onQuotaSaved,
  masukBasis: controlledMasukBasis,
  hasTuAccess = false,
  tuTariffs,
  readOnly = false,
}: OverviewViewProps) {
  const [targets, setTargets] = useState<PsbQuotaTargets>(() =>
    loadQuotaTargetsForYear(activeYear, availableYears)
  );
  const [internalMasukBasis] = useState<MasukBasis>(loadMasukBasis);
  const masukBasis = controlledMasukBasis ?? internalMasukBasis;
  const [quotaModalOpen, setQuotaModalOpen] = useState(false);
  const [quotaTableOpen, setQuotaTableOpen] = useState(false);
  const [showAllDoubtAndWithdrawn, setShowAllDoubtAndWithdrawn] =
    useState(false);
  const [rekapShortcut, setRekapShortcut] = useState<{
    title: string;
    subtitle: string;
    navigateTo: 'internal' | 'external';
    items: Applicant[];
  } | null>(null);

  useEffect(() => {
    setTargets(loadQuotaTargetsForYear(activeYear, availableYears));
  }, [activeYear, availableYears, quotaVersion]);

  const handleSaveTargets = (next: PsbQuotaTargets) => {
    const targetYear =
      activeYear === 'ALL' ? DEFAULT_ACADEMIC_YEAR : activeYear;
    const saved = saveQuotaTargetsForYear(targetYear, next);
    if (activeYear === 'ALL') {
      setTargets(loadQuotaTargetsForYear('ALL', availableYears));
    } else {
      setTargets(saved);
    }
    onQuotaSaved?.();
  };

  // Lists by track
  const internalList = applicants.filter((a) => a.track === 'internal_sma');
  const externalList = applicants.filter((a) => a.track !== 'internal_sma');
  const externalSmpList = applicants.filter((a) => a.track === 'eksternal_smp');
  const externalSmaList = applicants.filter((a) => a.track === 'eksternal_sma');

  // Active incoming count based on selected Masuk calculation mode
  const isActiveSeat = (a: Applicant) => {
    if (masukBasis === 'exclude_ragu') {
      return a.status !== 'mengundurkan_diri' && a.status !== 'ragu';
    }
    return a.status === 'diterima';
  };

  const countDiterimaOnly = applicants.filter(
    (a) => a.status === 'diterima'
  ).length;
  const countRaguOnly = applicants.filter((a) => a.status === 'ragu').length;

  const activeInternal = countByGender(internalList.filter(isActiveSeat));
  const activeEksSmp = countByGender(externalSmpList.filter(isActiveSeat));
  const activeEksSma = countByGender(externalSmaList.filter(isActiveSeat));
  const activeTotalSma: GenderSplit = {
    putra: activeInternal.putra + activeEksSma.putra,
    putri: activeInternal.putri + activeEksSma.putri,
    total: activeInternal.total + activeEksSma.total,
  };
  const activeAll: GenderSplit = {
    putra: activeEksSmp.putra + activeTotalSma.putra,
    putri: activeEksSmp.putri + activeTotalSma.putri,
    total: activeEksSmp.total + activeTotalSma.total,
  };

  // Totals including all statuses for Rekap tables
  const internalSummary = countByGender(internalList);
  const externalSummary = countByGender(externalList);
  const externalSmpSummary = countByGender(externalSmpList);
  const externalSmaSummary = countByGender(externalSmaList);

  // Target aggregations
  const targetSmpTotal =
    targets.eksternalSmp.putra + targets.eksternalSmp.putri;
  const targetInternalSmaTotal =
    targets.internalSma.putra + targets.internalSma.putri;
  const targetEksternalSmaTotal =
    targets.eksternalSma.putra + targets.eksternalSma.putri;
  const targetSmaPutra =
    targets.internalSma.putra + targets.eksternalSma.putra;
  const targetSmaPutri =
    targets.internalSma.putri + targets.eksternalSma.putri;
  const targetSmaTotal = targetSmaPutra + targetSmaPutri;

  const targetAllPutra = targets.eksternalSmp.putra + targetSmaPutra;
  const targetAllPutri = targets.eksternalSmp.putri + targetSmaPutri;
  const targetAllTotal = targetAllPutra + targetAllPutri;

  const quotaRows = [
    {
      key: 'eks_smp',
      label: 'SMP IT (Eksternal)',
      cellStyle: 'bg-sky-50 text-sky-800',
      target: { ...targets.eksternalSmp, total: targetSmpTotal },
      masuk: activeEksSmp,
    },
    {
      key: 'int_sma',
      label: 'SMA IT · Internal IX',
      cellStyle: 'bg-emerald-50 text-emerald-800',
      target: { ...targets.internalSma, total: targetInternalSmaTotal },
      masuk: activeInternal,
    },
    {
      key: 'eks_sma',
      label: 'SMA IT · Eksternal',
      cellStyle: 'bg-teal-50 text-teal-800',
      target: { ...targets.eksternalSma, total: targetEksternalSmaTotal },
      masuk: activeEksSma,
    },
    {
      key: 'tot_sma',
      label: 'Total SMA IT (Int + Eks)',
      cellStyle: 'bg-indigo-50 text-indigo-800',
      target: {
        putra: targetSmaPutra,
        putri: targetSmaPutri,
        total: targetSmaTotal,
      },
      masuk: activeTotalSma,
    },
  ];

  const rekapRows: Array<{
    status: RegistrationStatus;
    internalLabel: string;
    externalLabel: string;
    cellStyle: string;
  }> = [
    {
      status: 'mendaftar',
      internalLabel: 'Terdaftar',
      externalLabel: 'Terdaftar',
      cellStyle: 'bg-emerald-50 text-emerald-700',
    },
    {
      status: 'tes_seleksi',
      internalLabel: 'Tes Seleksi',
      externalLabel: 'Tes Seleksi',
      cellStyle: 'bg-sky-50 text-sky-700',
    },
    {
      status: 'diterima',
      internalLabel: 'Diterima',
      externalLabel: 'Diterima',
      cellStyle: 'bg-teal-50 text-teal-800',
    },
    {
      status: 'ragu',
      internalLabel: 'Ragu',
      externalLabel: 'Ragu',
      cellStyle: 'bg-purple-50 text-purple-700',
    },
    {
      status: 'mengundurkan_diri',
      internalLabel: 'Tidak Lanjut',
      externalLabel: 'Mengundurkan Diri',
      cellStyle: 'bg-red-50 text-red-700',
    },
  ];

  const leadCategories: LeadCategory[] = [
    'kontak_baru',
    'kontak_lama_bertanya',
    'wali_santri_mendaftar_kembali',
  ];

  const leadCounts = leadCategories.reduce(
    (acc, cat) => {
      acc[cat] = leads.filter((l) => l.leadCategory === cat).length;
      return acc;
    },
    {} as Record<LeadCategory, number>
  );

  const doubtAndWithdrawn = applicants
    .filter((a) => a.status === 'ragu' || a.status === 'mengundurkan_diri')
    .sort((a, b) => getApplicantRecencyMs(b) - getApplicantRecencyMs(a));

  const effectiveTariffs = tuTariffs || loadTuTariffs();
  const diterimaList = applicants.filter((a) => a.status === 'diterima');
  const diterimaInternal = diterimaList.filter(
    (a) => a.track === 'internal_sma'
  );
  const diterimaEksternal = diterimaList.filter(
    (a) => a.track !== 'internal_sma'
  );

  const isLunasDaftarUlang = (a: Applicant): boolean => {
    const basis = getApplicantAnnualFeeBasis(effectiveTariffs, {
      track: a.track,
      gender: a.gender,
      academicYear: a.academicYear || DEFAULT_ACADEMIC_YEAR,
    });
    const summary = computeAnnualFeeSummary(
      a,
      basis.baseTariff,
      basis.uangBangunanBase
    );
    return (
      a.paymentStatus === 'lunas_daftar_ulang' || summary.progressPct >= 100
    );
  };

  const isBerkasLengkap = (a: Applicant): boolean =>
    computeReRegistrationDocsProgress(a.reRegistrationDocs, a.track).isComplete;

  const payIntLunas = diterimaInternal.filter(isLunasDaftarUlang).length;
  const payEksLunas = diterimaEksternal.filter(isLunasDaftarUlang).length;
  const payAllLunas = payIntLunas + payEksLunas;

  const docsIntComplete = diterimaInternal.filter(isBerkasLengkap).length;
  const docsEksComplete = diterimaEksternal.filter(isBerkasLengkap).length;
  const docsAllComplete = docsIntComplete + docsEksComplete;

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 bg-white border border-slate-200 rounded-xl p-4 animate-pulse"
            />
          ))}
        </div>
        <div className="h-60 bg-white border border-slate-200 rounded-xl p-6 animate-pulse" />
        <div className="h-60 bg-white border border-slate-200 rounded-xl p-6 animate-pulse" />
      </div>
    );
  }

  const allShortageTotal = calcShortage(targetAllTotal, activeAll.total);
  const allShortagePutra = calcShortage(targetAllPutra, activeAll.putra);
  const allShortagePutri = calcShortage(targetAllPutri, activeAll.putri);

  const isEmpty = applicants.length === 0 && leads.length === 0;

  return (
    <div className="space-y-2.5">
      {isEmpty && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Belum Ada Data Pendaftar untuk{' '}
                {activeYear === 'ALL' ? 'Semua TA' : `TA ${activeYear}`}
              </h2>
              <p className="text-xs text-slate-600 max-w-2xl">
                Target kuota per jenjang &amp; gender sudah tampil di bawah. Mulai tambahkan pendaftar internal kelas 9, pendaftar eksternal SMP/SMA, atau kontak leads wali santri baru.
              </p>
            </div>
            {!readOnly && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenNewApplicant()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Pendaftar</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenNewLead}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Input Lead</span>
                </button>
              </div>
            )}
          </div>

          {otherYearSummaries.length > 0 && onSelectAcademicYear && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="text-xs text-amber-950 leading-relaxed">
                <span className="font-bold">Data sudah tersimpan di Tahun Ajaran lain:</span>{' '}
                {otherYearSummaries
                  .map(
                    (s) =>
                      `TA ${s.year} (${s.applicantCount} pendaftar${s.leadCount > 0 ? `, ${s.leadCount} leads` : ''})`
                  )
                  .join(' · ')}
                . Klik untuk membuka datanya langsung.
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {otherYearSummaries.map((s) => (
                  <button
                    key={s.year}
                    type="button"
                    onClick={() => onSelectAcademicYear(s.year)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-900 text-white text-xs font-semibold rounded-lg hover:bg-amber-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      Buka TA {s.year} ({s.applicantCount})
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onSelectAcademicYear('ALL')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-amber-300 text-amber-950 text-xs font-semibold rounded-lg hover:bg-amber-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Tampilkan Semua TA</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3-CARD TARGET SUMMARY STRIP */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <QuotaSummaryCard
          title="Total Gabungan"
          subtitle="Seluruh PSB (SMP IT + SMA IT)"
          masukTotal={activeAll.total}
          targetTotal={targetAllTotal}
          masukPutra={activeAll.putra}
          targetPutra={targetAllPutra}
          masukPutri={activeAll.putri}
          targetPutri={targetAllPutri}
          accent="teal"
          footnote={
            masukBasis !== 'diterima_only' &&
            activeAll.total !== countDiterimaOnly
              ? `${countDiterimaOnly} Diterima`
              : countRaguOnly > 0
                ? `${countRaguOnly} Ragu (terpisah)`
                : undefined
          }
        />

        <QuotaSummaryCard
          title="SMP IT"
          subtitle="Jalur Eksternal"
          masukTotal={activeEksSmp.total}
          targetTotal={targetSmpTotal}
          masukPutra={activeEksSmp.putra}
          targetPutra={targets.eksternalSmp.putra}
          masukPutri={activeEksSmp.putri}
          targetPutri={targets.eksternalSmp.putri}
          accent="sky"
        />

        {(() => {
          const smaPctWidth = calcProgressWidth(
            activeTotalSma.total,
            targetSmaTotal
          );
          const smaShortage = calcShortage(targetSmaTotal, activeTotalSma.total);
          const intWidth = calcProgressWidth(
            activeInternal.total,
            targetInternalSmaTotal
          );
          const eksWidth = calcProgressWidth(
            activeEksSma.total,
            targetEksternalSmaTotal
          );

          return (
            <div className="bg-white border border-slate-200 rounded-xl p-2.5 sm:px-3 sm:py-2.5 flex flex-col justify-between gap-1.5 min-w-0">
              <div className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-slate-900 leading-tight truncate">
                      SMA IT
                    </h2>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                      Gabungan Internal IX &amp; Eksternal
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm sm:text-base font-bold font-mono tabular-nums leading-none text-indigo-700">
                      {formatPercent(activeTotalSma.total, targetSmaTotal)}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      capaian
                    </div>
                  </div>
                </div>

                <div className="flex items-baseline gap-1 font-mono tabular-nums">
                  <span className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 leading-none">
                    {activeTotalSma.total}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-slate-400">
                    / {targetSmaTotal}
                  </span>
                  <span className="text-[11px] font-sans font-medium text-slate-500 ml-0.5">
                    santri
                  </span>
                </div>

                <div className="space-y-0.5">
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        smaShortage.fulfilled ? 'bg-emerald-600' : 'bg-indigo-600'
                      }`}
                      style={{ width: `${smaPctWidth}%` }}
                    />
                  </div>
                  <div className="text-[11px]">
                    <span
                      className={`font-semibold tabular-nums ${
                        smaShortage.fulfilled
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {smaShortage.fulfilled
                        ? smaShortage.surplus > 0
                          ? `Terpenuhi (+${smaShortage.surplus})`
                          : 'Target terpenuhi'
                        : `Kurang ${smaShortage.remaining} santri`}
                    </span>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-1.5 space-y-1">
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-slate-700 truncate">
                      SMA Internal IX
                    </span>
                    <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0">
                      <span className="font-bold text-slate-900">
                        {activeInternal.total}/{targetInternalSmaTotal}
                      </span>
                      <span className="text-[10.5px] font-semibold text-indigo-700">
                        {formatPercent(
                          activeInternal.total,
                          targetInternalSmaTotal
                        )}
                      </span>
                    </div>
                  </div>
                  <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                      style={{ width: `${intWidth}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 font-mono tabular-nums leading-tight">
                    <span>
                      Putra: {activeInternal.putra}/{targets.internalSma.putra}
                    </span>
                    <span>
                      Putri: {activeInternal.putri}/{targets.internalSma.putri}
                    </span>
                  </div>
                </div>

                <div className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-slate-700 truncate">
                      SMA Eksternal
                    </span>
                    <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0">
                      <span className="font-bold text-slate-900">
                        {activeEksSma.total}/{targetEksternalSmaTotal}
                      </span>
                      <span className="text-[10.5px] font-semibold text-teal-700">
                        {formatPercent(
                          activeEksSma.total,
                          targetEksternalSmaTotal
                        )}
                      </span>
                    </div>
                  </div>
                  <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-600 rounded-full transition-all duration-300"
                      style={{ width: `${eksWidth}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 font-mono tabular-nums leading-tight">
                    <span>
                      Putra: {activeEksSma.putra}/{targets.eksternalSma.putra}
                    </span>
                    <span>
                      Putri: {activeEksSma.putri}/{targets.eksternalSma.putri}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* ACCORDION: TARGET KUOTA, SUDAH MASUK & SISA KURANG MATRIX (11 KOLOM) */}
      <section className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setQuotaTableOpen((prev) => !prev)}
            aria-expanded={quotaTableOpen}
            className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-800 transition-colors cursor-pointer"
          >
            {quotaTableOpen ? (
              <ChevronUp className="w-3.5 h-3.5 text-teal-700 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-teal-700 shrink-0" />
            )}
            <span>Lihat Rincian Kuota per Jalur &amp; Gender</span>
            <span className="text-[11px] font-semibold text-slate-500 font-mono tabular-nums">
              · {activeYear === 'ALL' ? 'Semua TA' : `TA ${activeYear}`}
            </span>
          </button>

          {!readOnly && activeYear !== 'ALL' && (
            <button
              type="button"
              onClick={() => setQuotaModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Atur Target Kuota</span>
            </button>
          )}
        </div>

        {quotaTableOpen && (
          <div className="space-y-2.5 pt-1 border-t border-slate-100">
            <p className="text-[11px] text-slate-500">
              {masukBasis === 'diterima_only'
                ? 'Rincian target per jenjang & gender dikurangi santri berstatus Diterima'
                : 'Rincian target per jenjang & gender dikurangi pendaftar proses & diterima (tidak termasuk Ragu & Mengundurkan Diri)'}{' '}
              · Baris Subtotal SMA IT adalah gabungan dari 2 jalur SMA di atasnya
            </p>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full border-separate border-spacing-0 text-xs">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-bold tracking-wide text-slate-700 uppercase">
                    <th
                      rowSpan={2}
                      className="sticky left-0 z-20 bg-slate-50 border-b border-r border-slate-200 py-1.5 px-2.5 text-center min-w-[135px] sm:min-w-[175px] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]"
                    >
                      Jenjang / Jalur
                    </th>
                    <th
                      colSpan={3}
                      className="border-b border-r border-slate-200 py-1.5 px-1.5 text-center bg-teal-50/70 text-teal-900"
                    >
                      Ikhwan (Putra)
                    </th>
                    <th
                      colSpan={3}
                      className="border-b border-r-2 border-r-slate-300 border-slate-200 py-1.5 px-1.5 text-center bg-purple-50/70 text-purple-900"
                    >
                      Akhwat (Putri)
                    </th>
                    <th
                      colSpan={4}
                      className="border-b border-slate-700 py-1.5 px-1.5 text-center bg-slate-800 text-white"
                    >
                      Keseluruhan (Ikhwan + Akhwat)
                    </th>
                  </tr>
                  <tr className="bg-slate-50 text-[10px] font-bold tracking-wide text-slate-600 uppercase">
                    <th className="border-b border-r border-slate-200 py-1 px-1.5 text-center">
                      Tgt
                    </th>
                    <th className="border-b border-r border-slate-200 py-1 px-1.5 text-center">
                      Msk
                    </th>
                    <th className="border-b border-r border-slate-200 py-1 px-1.5 text-center">
                      Krg
                    </th>
                    <th className="border-b border-r border-slate-200 py-1 px-1.5 text-center">
                      Tgt
                    </th>
                    <th className="border-b border-r border-slate-200 py-1 px-1.5 text-center">
                      Msk
                    </th>
                    <th className="border-b border-r-2 border-r-slate-300 border-slate-200 py-1 px-1.5 text-center">
                      Krg
                    </th>
                    <th className="border-b border-r border-slate-300 py-1 px-1.5 text-center bg-slate-200/80 text-slate-800">
                      Tgt
                    </th>
                    <th className="border-b border-r border-slate-300 py-1 px-1.5 text-center bg-slate-200/80 text-slate-800">
                      Msk
                    </th>
                    <th className="border-b border-r border-slate-300 py-1 px-1.5 text-center bg-slate-200/80 text-slate-800">
                      Krg
                    </th>
                    <th className="border-b border-slate-300 py-1 px-1.5 text-center bg-slate-200/80 text-slate-800">
                      %
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {quotaRows.map((row) => {
                    const sPutra = calcShortage(row.target.putra, row.masuk.putra);
                    const sPutri = calcShortage(row.target.putri, row.masuk.putri);
                    const sTotal = calcShortage(row.target.total, row.masuk.total);
                    const isSubtotal = row.key === 'tot_sma';
                    const isSmaBranch =
                      row.key === 'int_sma' || row.key === 'eks_sma';

                    return (
                      <tr
                        key={row.key}
                        className={
                          isSubtotal
                            ? 'bg-indigo-50/75 font-semibold'
                            : 'hover:bg-slate-50/60'
                        }
                      >
                        <td
                          className={`sticky left-0 z-10 border-r border-slate-200 py-1.5 px-2.5 text-center shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] ${
                            isSubtotal
                              ? 'bg-indigo-100/90 text-indigo-950 border-t border-t-indigo-200 border-b-2 border-b-slate-300'
                              : `border-b ${row.cellStyle}`
                          }`}
                        >
                          <div
                            className={`text-[11px] font-bold uppercase tracking-wide ${
                              isSmaBranch ? 'pl-1' : ''
                            }`}
                          >
                            {isSubtotal ? 'Subtotal SMA IT' : row.label}
                          </div>
                          {isSubtotal && (
                            <div className="text-[10px] font-medium text-indigo-700 leading-tight mt-0.5">
                              Gabungan 2 baris SMA di atas
                            </div>
                          )}
                        </td>

                        {/* Ikhwan */}
                        <td
                          className={`border-r border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums ${
                            isSubtotal
                              ? 'border-t border-t-indigo-200 border-b-2 border-b-slate-300 bg-indigo-50/70 text-indigo-950 font-semibold'
                              : 'border-b text-slate-700'
                          }`}
                        >
                          {row.target.putra}
                        </td>
                        <td
                          className={`border-r border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums font-bold ${
                            isSubtotal
                              ? 'border-t border-t-indigo-200 border-b-2 border-b-slate-300 bg-indigo-50/70 text-teal-800'
                              : 'border-b text-teal-700'
                          }`}
                        >
                          {row.masuk.putra}
                        </td>
                        <td
                          className={`border-r border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums font-bold ${
                            isSubtotal
                              ? `border-t border-t-indigo-200 border-b-2 border-b-slate-300 ${
                                  sPutra.fulfilled
                                    ? 'bg-indigo-50/85 text-emerald-700'
                                    : 'bg-indigo-50/85 text-red-700'
                                }`
                              : `border-b ${
                                  sPutra.fulfilled
                                    ? 'bg-emerald-50/60 text-emerald-700'
                                    : 'bg-amber-50/60 text-red-700'
                                }`
                          }`}
                        >
                          {sPutra.label}
                        </td>

                        {/* Akhwat */}
                        <td
                          className={`border-r border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums ${
                            isSubtotal
                              ? 'border-t border-t-indigo-200 border-b-2 border-b-slate-300 bg-indigo-50/70 text-indigo-950 font-semibold'
                              : 'border-b text-slate-700'
                          }`}
                        >
                          {row.target.putri}
                        </td>
                        <td
                          className={`border-r border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums font-bold ${
                            isSubtotal
                              ? 'border-t border-t-indigo-200 border-b-2 border-b-slate-300 bg-indigo-50/70 text-teal-800'
                              : 'border-b text-teal-700'
                          }`}
                        >
                          {row.masuk.putri}
                        </td>
                        <td
                          className={`border-r-2 border-r-slate-300 border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums font-bold ${
                            isSubtotal
                              ? `border-t border-t-indigo-200 border-b-2 border-b-slate-300 ${
                                  sPutri.fulfilled
                                    ? 'bg-indigo-50/85 text-emerald-700'
                                    : 'bg-indigo-50/85 text-red-700'
                                }`
                              : `border-b ${
                                  sPutri.fulfilled
                                    ? 'bg-emerald-50/60 text-emerald-700'
                                    : 'bg-amber-50/60 text-red-700'
                                }`
                          }`}
                        >
                          {sPutri.label}
                        </td>

                        {/* Keseluruhan (Distinct Cool Slate Zone) */}
                        <td
                          className={`border-r border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums font-bold ${
                            isSubtotal
                              ? 'border-t border-t-indigo-200 border-b-2 border-b-slate-300 bg-indigo-100/80 text-indigo-950'
                              : 'border-b bg-slate-100/80 text-slate-900'
                          }`}
                        >
                          {row.target.total}
                        </td>
                        <td
                          className={`border-r border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums font-bold ${
                            isSubtotal
                              ? 'border-t border-t-indigo-200 border-b-2 border-b-slate-300 bg-indigo-100/80 text-teal-900'
                              : 'border-b bg-slate-100/80 text-teal-800'
                          }`}
                        >
                          {row.masuk.total}
                        </td>
                        <td
                          className={`border-r border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums font-bold ${
                            isSubtotal
                              ? `border-t border-t-indigo-200 border-b-2 border-b-slate-300 ${
                                  sTotal.fulfilled
                                    ? 'bg-indigo-100/90 text-emerald-800'
                                    : 'bg-indigo-100/90 text-red-700'
                                }`
                              : `border-b ${
                                  sTotal.fulfilled
                                    ? 'bg-emerald-100/70 text-emerald-800'
                                    : 'bg-red-100/60 text-red-700'
                                }`
                          }`}
                        >
                          {sTotal.label}
                        </td>
                        <td
                          className={`py-1.5 px-1.5 text-center font-mono tabular-nums font-bold ${
                            isSubtotal
                              ? 'border-t border-t-indigo-200 border-b-2 border-b-slate-300 bg-indigo-100/80 text-indigo-900'
                              : 'border-b border-slate-200 bg-slate-100/80 text-slate-800'
                          }`}
                        >
                          {formatPercent(row.masuk.total, row.target.total)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-900 text-white text-[11px] font-bold">
                    <td className="sticky left-0 z-10 bg-slate-900 border-r border-slate-700 py-2 px-2.5 text-center shadow-[2px_0_6px_-2px_rgba(0,0,0,0.35)]">
                      <div className="uppercase tracking-wide">Total Seluruh</div>
                      <div className="text-[9.5px] font-normal text-slate-300 mt-0.5">
                        SMP IT + Subtotal SMA IT
                      </div>
                    </td>
                    <td className="border-r border-slate-700 py-2 px-1.5 text-center font-mono tabular-nums">
                      {targetAllPutra}
                    </td>
                    <td className="border-r border-slate-700 py-2 px-1.5 text-center font-mono tabular-nums text-emerald-300">
                      {activeAll.putra}
                    </td>
                    <td className="border-r border-slate-700 py-2 px-1.5 text-center font-mono tabular-nums text-amber-300">
                      {allShortagePutra.label}
                    </td>
                    <td className="border-r border-slate-700 py-2 px-1.5 text-center font-mono tabular-nums">
                      {targetAllPutri}
                    </td>
                    <td className="border-r border-slate-700 py-2 px-1.5 text-center font-mono tabular-nums text-emerald-300">
                      {activeAll.putri}
                    </td>
                    <td className="border-r-2 border-r-slate-500 border-slate-700 py-2 px-1.5 text-center font-mono tabular-nums text-amber-300">
                      {allShortagePutri.label}
                    </td>
                    <td className="bg-slate-950 border-r border-slate-700 py-2 px-1.5 text-center font-mono tabular-nums">
                      {targetAllTotal}
                    </td>
                    <td className="bg-slate-950 border-r border-slate-700 py-2 px-1.5 text-center font-mono tabular-nums text-emerald-300">
                      {activeAll.total}
                    </td>
                    <td className="bg-slate-950 border-r border-slate-700 py-2 px-1.5 text-center font-mono tabular-nums text-amber-300">
                      {allShortageTotal.label}
                    </td>
                    <td className="bg-slate-950 py-2 px-1.5 text-center font-mono tabular-nums text-teal-300">
                      {formatPercent(activeAll.total, targetAllTotal)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* REKAP & GRAFIK PENDAFTARAN PER BULAN */}
      <MonthlyRegistrationRecap
        applicants={applicants}
        activeYear={activeYear}
        availableYears={availableYears}
        onInspectApplicants={setRekapShortcut}
      />

      {/* REKAP INTERNAL IX SMP — Structured Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 lg:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 className="text-xs font-bold tracking-wide text-slate-800 uppercase">
              Rekap Internal IX SMP
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Santri kelas 9 Putra (Ikhwan) & Putri (Akhwat) SMP IT menuju SMA IT · Klik angka untuk lihat daftar
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!readOnly && (
              <button
                type="button"
                onClick={() => onOpenNewApplicant('internal_sma')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-teal-700 text-white text-[11px] font-semibold rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Internal</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('internal')}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
            >
              <span>Detail</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full border-separate border-spacing-0 text-xs">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-bold tracking-wide text-slate-700 uppercase">
                <th className="sticky left-0 z-20 bg-slate-50 border-b border-r border-slate-200 py-2 px-2 text-center min-w-[112px] sm:w-44 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                  Status
                </th>
                <th className="border-b border-r border-slate-200 py-2 px-2 text-center">
                  Ikhwan
                </th>
                <th className="border-b border-r border-slate-200 py-2 px-2 text-center">
                  Akhwat
                </th>
                <th className="border-b border-r border-slate-200 py-2 px-2 text-center">
                  Total
                </th>
                <th className="border-b border-slate-200 py-2 px-2 text-center">
                  Percent
                </th>
              </tr>
            </thead>
            <tbody>
              {rekapRows
                .filter((row) => row.status !== 'tes_seleksi')
                .map((row) => {
                  const list = internalList.filter((a) => a.status === row.status);
                  const split = countByGender(list);
                return (
                  <tr key={row.status} className="hover:bg-slate-50/60">
                    <td
                      className={`sticky left-0 z-10 border-b border-r border-slate-200 py-2 px-2 text-center text-[11px] font-bold tracking-wide uppercase shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] ${row.cellStyle}`}
                    >
                      {row.internalLabel}
                    </td>
                    <td className="border-b border-r border-slate-200 py-2 px-2 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setRekapShortcut({
                            title: `Internal IX SMP · ${row.internalLabel} (Ikhwan)`,
                            subtitle: `${split.putra} santri putra kelas 9 berstatus ${row.internalLabel}`,
                            navigateTo: 'internal',
                            items: list.filter((a) => a.gender === 'Putra'),
                          })
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          split.putra > 0
                            ? 'text-teal-700 hover:text-teal-900'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        {split.putra}
                      </button>
                    </td>
                    <td className="border-b border-r border-slate-200 py-2 px-2 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setRekapShortcut({
                            title: `Internal IX SMP · ${row.internalLabel} (Akhwat)`,
                            subtitle: `${split.putri} santri putri kelas 9 berstatus ${row.internalLabel}`,
                            navigateTo: 'internal',
                            items: list.filter((a) => a.gender === 'Putri'),
                          })
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          split.putri > 0
                            ? 'text-teal-700 hover:text-teal-900'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        {split.putri}
                      </button>
                    </td>
                    <td className="border-b border-r border-slate-200 py-2 px-2 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setRekapShortcut({
                            title: `Internal IX SMP · ${row.internalLabel} (Semua Gender)`,
                            subtitle: `${split.total} santri kelas 9 berstatus ${row.internalLabel}`,
                            navigateTo: 'internal',
                            items: list,
                          })
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          split.total > 0
                            ? 'text-teal-800 hover:text-teal-950'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        {split.total}
                      </button>
                    </td>
                    <td className="border-b border-slate-200 py-2 px-2 text-center font-mono tabular-nums font-bold text-teal-700">
                      {formatPercent(split.total, internalSummary.total)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 text-[11px] font-bold text-slate-900">
                <td className="sticky left-0 z-10 bg-slate-50 border-r border-slate-200 py-2 px-2 text-center uppercase tracking-wide shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                  Total Internal
                </td>
                <td className="border-r border-slate-200 py-2 px-2 text-center font-mono tabular-nums">
                  <button
                    type="button"
                    onClick={() =>
                      setRekapShortcut({
                        title: 'Total Internal IX SMP (Ikhwan)',
                        subtitle: `${internalSummary.putra} santri putra jalur internal`,
                        navigateTo: 'internal',
                        items: internalList.filter((a) => a.gender === 'Putra'),
                      })
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-800 cursor-pointer"
                  >
                    {internalSummary.putra}
                  </button>
                </td>
                <td className="border-r border-slate-200 py-2 px-2 text-center font-mono tabular-nums">
                  <button
                    type="button"
                    onClick={() =>
                      setRekapShortcut({
                        title: 'Total Internal IX SMP (Akhwat)',
                        subtitle: `${internalSummary.putri} santri putri jalur internal`,
                        navigateTo: 'internal',
                        items: internalList.filter((a) => a.gender === 'Putri'),
                      })
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-800 cursor-pointer"
                  >
                    {internalSummary.putri}
                  </button>
                </td>
                <td className="border-r border-slate-200 py-2 px-2 text-center font-mono tabular-nums text-teal-800">
                  <button
                    type="button"
                    onClick={() =>
                      setRekapShortcut({
                        title: 'Total Seluruh Pendaftar Internal IX SMP',
                        subtitle: `${internalSummary.total} santri jalur internal kelas 9`,
                        navigateTo: 'internal',
                        items: internalList,
                      })
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-950 cursor-pointer"
                  >
                    {internalSummary.total}
                  </button>
                </td>
                <td className="py-2 px-2 text-center font-mono tabular-nums">
                  {internalSummary.total > 0 ? '100.0%' : '0.0%'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* REKAP EKSTERNAL — Structured 9-Column Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 lg:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 className="text-xs font-bold tracking-wide text-slate-800 uppercase">
              Rekap Eksternal
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Pendaftar umum jenjang SMP IT & SMA IT berdasarkan Putra (Ikhwan) dan Putri (Akhwat) · Klik angka untuk lihat daftar
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!readOnly && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenNewApplicant('eksternal_smp')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-900 text-white text-[11px] font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Eksternal SMP</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenNewApplicant('eksternal_sma')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-300 text-slate-800 text-[11px] font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Eksternal SMA</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => onNavigate('external')}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer ml-1"
            >
              <span>Detail</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full border-separate border-spacing-0 text-xs">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-bold tracking-wide text-slate-700 uppercase">
                <th className="sticky left-0 z-20 bg-slate-50 border-b border-r border-slate-200 py-2 px-2 text-center min-w-[116px] sm:min-w-[138px] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                  Status
                </th>
                <th className="border-b border-r border-slate-200 py-1.5 px-1 text-center leading-tight bg-sky-50/70 text-sky-900">
                  Ikhwan
                  <br />
                  SMP
                </th>
                <th className="border-b border-r border-slate-200 py-1.5 px-1 text-center leading-tight bg-sky-50/70 text-sky-900">
                  Akhwat
                  <br />
                  SMP
                </th>
                <th className="border-b border-r border-slate-200 py-1.5 px-1 text-center leading-tight bg-sky-100/70 text-sky-950">
                  Jumlah
                  <br />
                  SMP
                </th>
                <th className="border-b border-r border-slate-200 py-1.5 px-1 text-center leading-tight bg-teal-50/70 text-teal-900">
                  Ikhwan
                  <br />
                  SMA
                </th>
                <th className="border-b border-r border-slate-200 py-1.5 px-1 text-center leading-tight bg-teal-50/70 text-teal-900">
                  Akhwat
                  <br />
                  SMA
                </th>
                <th className="border-b border-r border-slate-200 py-1.5 px-1 text-center leading-tight bg-teal-100/70 text-teal-950">
                  Jumlah
                  <br />
                  SMA
                </th>
                <th className="border-b border-r border-slate-200 py-2 px-1 text-center">
                  Total
                </th>
                <th className="border-b border-slate-200 py-2 px-1 text-center">
                  Percent
                </th>
              </tr>
            </thead>
            <tbody>
              {rekapRows.map((row) => {
                const smpByStatus = externalSmpList.filter(
                  (a) => a.status === row.status
                );
                const smaByStatus = externalSmaList.filter(
                  (a) => a.status === row.status
                );
                const smpSplit = countByGender(smpByStatus);
                const smaSplit = countByGender(smaByStatus);
                const rowAllItems = [...smpByStatus, ...smaByStatus];
                const rowTotal = rowAllItems.length;
                return (
                  <tr key={row.status} className="hover:bg-slate-50/60">
                    <td
                      className={`sticky left-0 z-10 border-b border-r border-slate-200 py-2 px-2 text-center text-[11px] font-bold tracking-wide uppercase shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] ${row.cellStyle}`}
                    >
                      {row.externalLabel}
                    </td>
                    <td className="border-b border-r border-slate-200 py-2 px-1 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setRekapShortcut({
                            title: `Eksternal SMP IT · ${row.externalLabel} (Ikhwan)`,
                            subtitle: `${smpSplit.putra} pendaftar putra SMP IT berstatus ${row.externalLabel}`,
                            navigateTo: 'external',
                            items: smpByStatus.filter((a) => a.gender === 'Putra'),
                          })
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          smpSplit.putra > 0
                            ? 'text-teal-700 hover:text-teal-900'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        {smpSplit.putra}
                      </button>
                    </td>
                    <td className="border-b border-r border-slate-200 py-2 px-1 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setRekapShortcut({
                            title: `Eksternal SMP IT · ${row.externalLabel} (Akhwat)`,
                            subtitle: `${smpSplit.putri} pendaftar putri SMP IT berstatus ${row.externalLabel}`,
                            navigateTo: 'external',
                            items: smpByStatus.filter((a) => a.gender === 'Putri'),
                          })
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          smpSplit.putri > 0
                            ? 'text-teal-700 hover:text-teal-900'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        {smpSplit.putri}
                      </button>
                    </td>
                    <td className="border-b border-r border-slate-200 py-2 px-1 text-center bg-sky-50/40">
                      <button
                        type="button"
                        onClick={() =>
                          setRekapShortcut({
                            title: `Eksternal SMP IT · ${row.externalLabel} (Jumlah SMP)`,
                            subtitle: `${smpSplit.total} pendaftar SMP IT berstatus ${row.externalLabel}`,
                            navigateTo: 'external',
                            items: smpByStatus,
                          })
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          smpSplit.total > 0
                            ? 'text-sky-900 hover:text-sky-950'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        {smpSplit.total}
                      </button>
                    </td>
                    <td className="border-b border-r border-slate-200 py-2 px-1 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setRekapShortcut({
                            title: `Eksternal SMA IT · ${row.externalLabel} (Ikhwan)`,
                            subtitle: `${smaSplit.putra} pendaftar putra SMA IT berstatus ${row.externalLabel}`,
                            navigateTo: 'external',
                            items: smaByStatus.filter((a) => a.gender === 'Putra'),
                          })
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          smaSplit.putra > 0
                            ? 'text-teal-700 hover:text-teal-900'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        {smaSplit.putra}
                      </button>
                    </td>
                    <td className="border-b border-r border-slate-200 py-2 px-1 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setRekapShortcut({
                            title: `Eksternal SMA IT · ${row.externalLabel} (Akhwat)`,
                            subtitle: `${smaSplit.putri} pendaftar putri SMA IT berstatus ${row.externalLabel}`,
                            navigateTo: 'external',
                            items: smaByStatus.filter((a) => a.gender === 'Putri'),
                          })
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          smaSplit.putri > 0
                            ? 'text-teal-700 hover:text-teal-900'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        {smaSplit.putri}
                      </button>
                    </td>
                    <td className="border-b border-r border-slate-200 py-2 px-1 text-center bg-teal-50/40">
                      <button
                        type="button"
                        onClick={() =>
                          setRekapShortcut({
                            title: `Eksternal SMA IT · ${row.externalLabel} (Jumlah SMA)`,
                            subtitle: `${smaSplit.total} pendaftar SMA IT berstatus ${row.externalLabel}`,
                            navigateTo: 'external',
                            items: smaByStatus,
                          })
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          smaSplit.total > 0
                            ? 'text-teal-900 hover:text-teal-950'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        {smaSplit.total}
                      </button>
                    </td>
                    <td className="border-b border-r border-slate-200 py-2 px-1 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setRekapShortcut({
                            title: `Eksternal · ${row.externalLabel} (Semua Jenjang)`,
                            subtitle: `${rowTotal} pendaftar eksternal berstatus ${row.externalLabel}`,
                            navigateTo: 'external',
                            items: rowAllItems,
                          })
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          rowTotal > 0
                            ? 'text-slate-900 hover:text-teal-800'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        {rowTotal}
                      </button>
                    </td>
                    <td className="border-b border-slate-200 py-2 px-1 text-center font-mono tabular-nums font-bold text-teal-700">
                      {formatPercent(rowTotal, externalSummary.total)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 text-[11px] font-bold text-slate-900">
                <td className="sticky left-0 z-10 bg-slate-50 border-r border-slate-200 py-2 px-2 text-center uppercase tracking-wide shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                  Total Eksternal
                </td>
                <td className="border-r border-slate-200 py-2 px-1 text-center font-mono tabular-nums">
                  <button
                    type="button"
                    onClick={() =>
                      setRekapShortcut({
                        title: 'Total Eksternal SMP IT (Ikhwan)',
                        subtitle: `${externalSmpSummary.putra} pendaftar putra SMP IT`,
                        navigateTo: 'external',
                        items: externalSmpList.filter((a) => a.gender === 'Putra'),
                      })
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-800 cursor-pointer"
                  >
                    {externalSmpSummary.putra}
                  </button>
                </td>
                <td className="border-r border-slate-200 py-2 px-1 text-center font-mono tabular-nums">
                  <button
                    type="button"
                    onClick={() =>
                      setRekapShortcut({
                        title: 'Total Eksternal SMP IT (Akhwat)',
                        subtitle: `${externalSmpSummary.putri} pendaftar putri SMP IT`,
                        navigateTo: 'external',
                        items: externalSmpList.filter((a) => a.gender === 'Putri'),
                      })
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-800 cursor-pointer"
                  >
                    {externalSmpSummary.putri}
                  </button>
                </td>
                <td className="border-r border-slate-200 py-2 px-1 text-center font-mono tabular-nums bg-sky-50/70 text-sky-900">
                  <button
                    type="button"
                    onClick={() =>
                      setRekapShortcut({
                        title: 'Total Eksternal SMP IT (Semua Gender)',
                        subtitle: `${externalSmpSummary.total} pendaftar SMP IT`,
                        navigateTo: 'external',
                        items: externalSmpList,
                      })
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-sky-950 cursor-pointer"
                  >
                    {externalSmpSummary.total}
                  </button>
                </td>
                <td className="border-r border-slate-200 py-2 px-1 text-center font-mono tabular-nums">
                  <button
                    type="button"
                    onClick={() =>
                      setRekapShortcut({
                        title: 'Total Eksternal SMA IT (Ikhwan)',
                        subtitle: `${externalSmaSummary.putra} pendaftar putra SMA IT`,
                        navigateTo: 'external',
                        items: externalSmaList.filter((a) => a.gender === 'Putra'),
                      })
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-800 cursor-pointer"
                  >
                    {externalSmaSummary.putra}
                  </button>
                </td>
                <td className="border-r border-slate-200 py-2 px-1 text-center font-mono tabular-nums">
                  <button
                    type="button"
                    onClick={() =>
                      setRekapShortcut({
                        title: 'Total Eksternal SMA IT (Akhwat)',
                        subtitle: `${externalSmaSummary.putri} pendaftar putri SMA IT`,
                        navigateTo: 'external',
                        items: externalSmaList.filter((a) => a.gender === 'Putri'),
                      })
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-800 cursor-pointer"
                  >
                    {externalSmaSummary.putri}
                  </button>
                </td>
                <td className="border-r border-slate-200 py-2 px-1 text-center font-mono tabular-nums bg-teal-50/70 text-teal-900">
                  <button
                    type="button"
                    onClick={() =>
                      setRekapShortcut({
                        title: 'Total Eksternal SMA IT (Semua Gender)',
                        subtitle: `${externalSmaSummary.total} pendaftar SMA IT`,
                        navigateTo: 'external',
                        items: externalSmaList,
                      })
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-950 cursor-pointer"
                  >
                    {externalSmaSummary.total}
                  </button>
                </td>
                <td className="border-r border-slate-200 py-2 px-1 text-center font-mono tabular-nums text-slate-900">
                  <button
                    type="button"
                    onClick={() =>
                      setRekapShortcut({
                        title: 'Total Seluruh Pendaftar Eksternal',
                        subtitle: `${externalSummary.total} pendaftar eksternal SMP & SMA`,
                        navigateTo: 'external',
                        items: externalList,
                      })
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-800 cursor-pointer"
                  >
                    {externalSummary.total}
                  </button>
                </td>
                <td className="py-2 px-1 text-center font-mono tabular-nums">
                  {externalSummary.total > 0 ? '100.0%' : '0.0%'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Attention Table (Ragu & Mengundurkan Diri) & Leads Summary Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Attention Table: Ragu & Mengundurkan Diri */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Alasan Ragu-ragu &amp; Mengundurkan Diri
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {doubtAndWithdrawn.length > 3 && !showAllDoubtAndWithdrawn
                  ? `Menampilkan 3 data terbaru dari ${doubtAndWithdrawn.length} catatan (internal & eksternal)`
                  : 'Catatan evaluasi dari jalur internal maupun eksternal'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {doubtAndWithdrawn.length > 3 ? (
                <button
                  type="button"
                  onClick={() =>
                    setShowAllDoubtAndWithdrawn((prev) => !prev)
                  }
                  aria-expanded={showAllDoubtAndWithdrawn}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
                >
                  {showAllDoubtAndWithdrawn
                    ? 'Ringkas (3)'
                    : `Lihat Semua (${doubtAndWithdrawn.length})`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('pipeline')}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
                >
                  Lihat Semua ({doubtAndWithdrawn.length})
                </button>
              )}
            </div>
          </div>

          {doubtAndWithdrawn.length === 0 ? (
            <div className="p-8 text-sm text-slate-500 text-center flex-1 flex items-center justify-center">
              Saat ini belum ada pendaftar berstatus Ragu-ragu atau Mengundurkan Diri.
            </div>
          ) : (
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Santri & Jalur</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Alasan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {(showAllDoubtAndWithdrawn
                    ? doubtAndWithdrawn
                    : doubtAndWithdrawn.slice(0, 3)
                  ).map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 align-top">
                        <div className="font-semibold text-slate-900">
                          {item.fullName}
                        </div>
                        {getTransferBadgeLabel(item) && (
                          <div className="mt-1">
                            <span className="inline-flex items-center px-2 py-0.5 text-[10.5px] font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-md">
                              {getTransferBadgeLabel(item)}
                            </span>
                          </div>
                        )}
                        <div className="text-xs text-slate-500 mt-0.5">
                          {item.gender} · {item.targetLevel} (
                          {item.track === 'internal_sma'
                            ? `Internal ${item.originClass}`
                            : 'Eksternal'}
                          )
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <StatusLabel status={item.status} />
                      </td>
                      <td className="py-3 px-4 align-top max-w-sm">
                        {item.statusCategoryReason && (
                          <div className="text-xs font-semibold text-slate-800">
                            {item.statusCategoryReason}
                          </div>
                        )}
                        <div className="text-xs text-slate-600 mt-0.5 leading-snug">
                          {item.statusReason || '-'}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Kontak Leads Masuk & Rekap Kategori */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Kontak Leads Masuk &amp; Rekap Kategori
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Prospek wali santri sebelum registrasi resmi
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('leads')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
            >
              <span>Buka Leads</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-3 border border-slate-200 rounded-lg overflow-hidden text-center">
              <div className="py-2 px-2 bg-emerald-50/70 border-r border-slate-200">
                <div className="text-[10px] font-semibold text-emerald-700 uppercase">
                  Baru
                </div>
                <div className="text-base font-bold text-emerald-700 font-mono tabular-nums leading-tight mt-0.5">
                  {leadCounts.kontak_baru}
                </div>
              </div>
              <div className="py-2 px-2 bg-amber-50/70 border-r border-slate-200">
                <div className="text-[10px] font-semibold text-amber-800 uppercase">
                  Lama
                </div>
                <div className="text-base font-bold text-amber-800 font-mono tabular-nums leading-tight mt-0.5">
                  {leadCounts.kontak_lama_bertanya}
                </div>
              </div>
              <div className="py-2 px-2 bg-sky-50/70">
                <div className="text-[10px] font-semibold text-sky-800 uppercase">
                  Wali Lagi
                </div>
                <div className="text-base font-bold text-sky-800 font-mono tabular-nums leading-tight mt-0.5">
                  {leadCounts.wali_santri_mendaftar_kembali}
                </div>
              </div>
            </div>
            <div className="text-xs text-slate-600 font-mono tabular-nums flex items-center justify-between px-0.5">
              <span>Total Kontak Leads: {leads.length}</span>
              <span>
                Sudah Mendaftar:{' '}
                {leads.filter((l) => l.followUpStatus === 'dikonversi').length}
              </span>
            </div>
          </div>

          <div className="divide-y divide-slate-100 border-t border-slate-100 pt-3">
            {leadCategories.map((cat) => {
              const count = leadCounts[cat];
              const pct =
                leads.length > 0 ? Math.round((count / leads.length) * 100) : 0;
              return (
                <div
                  key={cat}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-800">
                      {LEAD_CATEGORY_LABELS[cat]}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {cat === 'kontak_baru' &&
                        'Calon wali pertama kali menghubungi panitia'}
                      {cat === 'kontak_lama_bertanya' &&
                        'Kontak periode lalu yang kembali menanyakan info'}
                      {cat === 'wali_santri_mendaftar_kembali' &&
                        'Wali santri/alumni existing mendaftarkan anak berikutnya'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-lg font-bold text-slate-900 font-mono tabular-nums">
                      {count}
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      {pct}%
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {!readOnly && (
            <button
              type="button"
              onClick={onOpenNewLead}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Input Kontak Lead Baru</span>
            </button>
          )}
        </div>
      </div>

      {/* 2-CARD KESIAPAN DAFTAR ULANG (KHUSUS TU) — PALING BAWAH */}
      {hasTuAccess && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Card A: Pembayaran Daftar Ulang */}
          {(() => {
            const totalDiterima = diterimaList.length;
            const unpaidAll = Math.max(0, totalDiterima - payAllLunas);
            const unpaidInt = Math.max(0, diterimaInternal.length - payIntLunas);
            const unpaidEks = Math.max(0, diterimaEksternal.length - payEksLunas);
            return (
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 min-w-0">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-sm font-bold text-slate-900 leading-tight truncate">
                        Pembayaran Daftar Ulang
                      </h2>
                      <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                        Santri Diterima Lunas Awal Tahun (TU)
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-base sm:text-lg font-bold font-mono tabular-nums leading-none text-emerald-700">
                        {formatPercent(payAllLunas, totalDiterima)}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        pelunasan
                      </div>
                    </div>
                  </div>

                  <div className="flex items-baseline gap-1 font-mono tabular-nums">
                    <span className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-slate-900 leading-none">
                      {payAllLunas}
                    </span>
                    <span className="text-sm sm:text-base font-semibold text-slate-400">
                      / {totalDiterima}
                    </span>
                    <span className="text-[11px] font-sans font-medium text-slate-500 ml-0.5">
                      Santri
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                        style={{
                          width: `${calcProgressWidth(payAllLunas, totalDiterima)}%`,
                        }}
                      />
                    </div>
                    <div className="text-[11px]">
                      <span
                        className={`font-semibold tabular-nums ${
                          totalDiterima === 0
                            ? 'text-slate-500'
                            : unpaidAll === 0
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {totalDiterima === 0
                          ? 'Belum ada santri berstatus Diterima'
                          : unpaidAll === 0
                            ? 'Semua santri Diterima sudah lunas'
                            : `Sisa ${unpaidAll} santri belum lunas`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-2.5 space-y-2">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-slate-700 truncate">
                        Internal (SMA IT)
                      </span>
                      <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0">
                        <span className="font-bold text-slate-900">
                          {payIntLunas}/{diterimaInternal.length}
                        </span>
                        <span
                          className={`text-[10.5px] font-semibold ${
                            unpaidInt === 0 ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {diterimaInternal.length === 0
                            ? '0'
                            : unpaidInt === 0
                              ? 'Lunas'
                              : `-${unpaidInt} blm`}
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                        style={{
                          width: `${calcProgressWidth(
                            payIntLunas,
                            diterimaInternal.length
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-slate-700 truncate">
                        Eksternal (SMP &amp; SMA)
                      </span>
                      <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0">
                        <span className="font-bold text-slate-900">
                          {payEksLunas}/{diterimaEksternal.length}
                        </span>
                        <span
                          className={`text-[10.5px] font-semibold ${
                            unpaidEks === 0 ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {diterimaEksternal.length === 0
                            ? '0'
                            : unpaidEks === 0
                              ? 'Lunas'
                              : `-${unpaidEks} blm`}
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-teal-600 rounded-full transition-all duration-300"
                        style={{
                          width: `${calcProgressWidth(
                            payEksLunas,
                            diterimaEksternal.length
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Card B: Kelengkapan Berkas */}
          {(() => {
            const totalDiterima = diterimaList.length;
            const missingAll = Math.max(0, totalDiterima - docsAllComplete);
            const missingInt = Math.max(
              0,
              diterimaInternal.length - docsIntComplete
            );
            const missingEks = Math.max(
              0,
              diterimaEksternal.length - docsEksComplete
            );
            return (
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 min-w-0">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-sm font-bold text-slate-900 leading-tight truncate">
                        Kelengkapan Berkas
                      </h2>
                      <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                        Berkas lengkap 7/7 (Eksternal) · 3/3 (Internal)
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-base sm:text-lg font-bold font-mono tabular-nums leading-none text-teal-700">
                        {formatPercent(docsAllComplete, totalDiterima)}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        lengkap
                      </div>
                    </div>
                  </div>

                  <div className="flex items-baseline gap-1 font-mono tabular-nums">
                    <span className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-slate-900 leading-none">
                      {docsAllComplete}
                    </span>
                    <span className="text-sm sm:text-base font-semibold text-slate-400">
                      / {totalDiterima}
                    </span>
                    <span className="text-[11px] font-sans font-medium text-slate-500 ml-0.5">
                      Santri
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-teal-600 rounded-full transition-all duration-300"
                        style={{
                          width: `${calcProgressWidth(
                            docsAllComplete,
                            totalDiterima
                          )}%`,
                        }}
                      />
                    </div>
                    <div className="text-[11px]">
                      <span
                        className={`font-semibold tabular-nums ${
                          totalDiterima === 0
                            ? 'text-slate-500'
                            : missingAll === 0
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {totalDiterima === 0
                          ? 'Belum ada santri berstatus Diterima'
                          : missingAll === 0
                            ? 'Semua berkas santri Diterima lengkap'
                            : `Sisa ${missingAll} santri kurang berkas`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-2.5 space-y-2">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-slate-700 truncate">
                        Internal (3/3 berkas)
                      </span>
                      <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0">
                        <span className="font-bold text-slate-900">
                          {docsIntComplete}/{diterimaInternal.length}
                        </span>
                        <span
                          className={`text-[10.5px] font-semibold ${
                            missingInt === 0 ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {diterimaInternal.length === 0
                            ? '0'
                            : missingInt === 0
                              ? 'Lengkap'
                              : `-${missingInt} krg`}
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                        style={{
                          width: `${calcProgressWidth(
                            docsIntComplete,
                            diterimaInternal.length
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-slate-700 truncate">
                        Eksternal (7/7 berkas)
                      </span>
                      <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0">
                        <span className="font-bold text-slate-900">
                          {docsEksComplete}/{diterimaEksternal.length}
                        </span>
                        <span
                          className={`text-[10.5px] font-semibold ${
                            missingEks === 0 ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {diterimaEksternal.length === 0
                            ? '0'
                            : missingEks === 0
                              ? 'Lengkap'
                              : `-${missingEks} krg`}
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-sky-600 rounded-full transition-all duration-300"
                        style={{
                          width: `${calcProgressWidth(
                            docsEksComplete,
                            diterimaEksternal.length
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {!readOnly && (
        <QuotaTargetModal
          open={quotaModalOpen}
          academicYearLabel={
            activeYear === 'ALL' ? DEFAULT_ACADEMIC_YEAR : activeYear
          }
          targets={targets}
          onClose={() => setQuotaModalOpen(false)}
          onSave={handleSaveTargets}
        />
      )}

      {rekapShortcut && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          onClick={() => setRekapShortcut(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  {rekapShortcut.title}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {rekapShortcut.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRekapShortcut(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                aria-label="Tutup daftar singkat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 divide-y divide-slate-100">
              {rekapShortcut.items.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Belum ada nama pendaftar pada kelompok status dan gender ini.
                </div>
              ) : (
                rekapShortcut.items.map((item, idx) => (
                  <div
                    key={item.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono tabular-nums text-slate-400">
                          {idx + 1}.
                        </span>
                        <span className="text-sm font-semibold text-slate-900">
                          {item.fullName}
                        </span>
                        {getTransferBadgeLabel(item) && (
                          <span className="inline-flex items-center px-2 py-0.5 text-[10.5px] font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-md">
                            {getTransferBadgeLabel(item)}
                          </span>
                        )}
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          {item.registrationCode} · {item.gender}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 pl-5">
                        {item.targetLevel}
                        {item.track === 'internal_sma' && item.originClass !== '-'
                          ? ` (${item.originClass})`
                          : ` · ${item.originSchoolName}`}
                        {' · '}
                        Wali: {item.parentName} ({item.parentPhone})
                        {item.registrationDate ? (
                          <span className="text-slate-500 font-mono tabular-nums">
                            {' · '}Tgl daftar: {item.registrationDate}
                          </span>
                        ) : null}
                      </div>
                      {(item.status === 'ragu' ||
                        item.status === 'mengundurkan_diri') &&
                        item.statusReason && (
                          <div className="text-[11px] text-slate-500 pl-5">
                            Alasan:{' '}
                            {item.statusCategoryReason
                              ? `${item.statusCategoryReason} — `
                              : ''}
                            {item.statusReason}
                          </div>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pl-5 sm:pl-0 shrink-0">
                      <StatusLabel status={item.status} />
                      {!readOnly && (
                        <>
                          <PaymentStatusBadge status={item.paymentStatus} />
                          <span className="text-[11px] font-mono tabular-nums text-slate-600">
                            {item.track === 'internal_sma'
                              ? 'Rp 0'
                              : formatRupiah(item.registrationFeeAmount)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setRekapShortcut(null)}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = rekapShortcut.navigateTo;
                  setRekapShortcut(null);
                  onNavigate(target);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 cursor-pointer"
              >
                <span>
                  Buka Daftar{' '}
                  {rekapShortcut.navigateTo === 'internal'
                    ? 'Internal'
                    : 'Eksternal'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
      {!readOnly && onChangeSiblingFollowUpStatus && onEnrollSibling && (
        <div className="mt-6">
          <SiblingFollowUpSection
            variant="compact"
            activeYear={activeYear}
            prospects={siblingProspects}
            yearSummaries={siblingYearSummaries}
            allYearsTotal={siblingAllYearsTotal}
            unscheduledCount={unscheduledSiblingCount}
            onSelectAcademicYear={onSelectAcademicYear}
            onChangeStatus={onChangeSiblingFollowUpStatus}
            onChangeActualGrade={onChangeActualGrade}
            onEnrollSibling={onEnrollSibling}
            onOpenLeads={() => onNavigate('leads')}
          />
        </div>
      )}

    </div>
  );
}
