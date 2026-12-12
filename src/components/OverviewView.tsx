import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Plus,
  SlidersHorizontal,
  UserPlus,
} from 'lucide-react';
import {
  loadQuotaTargetsForYear,
  PsbQuotaTargets,
  saveQuotaTargetsForYear,
} from '../services/quotaService';
import {
  ActiveView,
  Applicant,
  DEFAULT_ACADEMIC_YEAR,
  LEAD_CATEGORY_LABELS,
  Lead,
  LeadCategory,
  RegistrationStatus,
} from '../types/psb';
import { MonthlyRegistrationRecap } from './MonthlyRegistrationRecap';
import { QuotaTargetModal } from './QuotaTargetModal';
import { RecapDrilldownModal } from './RecapDrilldownModal';
import { StatusLabel } from './StatusLabel';

interface OverviewViewProps {
  applicants: Applicant[];
  leads: Lead[];
  activeYear: string;
  availableYears: string[];
  loading: boolean;
  onNavigate: (view: ActiveView) => void;
  onOpenNewApplicant: (
    track?: 'internal_sma' | 'eksternal_smp' | 'eksternal_sma'
  ) => void;
  onOpenNewLead: () => void;
  onEditApplicant?: (applicant: Applicant) => void;
  onChangeStatus?: (applicant: Applicant) => void;
  quotaVersion?: number;
  onQuotaSaved?: () => void;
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
  label: string;
  fulfilled: boolean;
} {
  const diff = target - current;
  if (diff <= 0) {
    return {
      remaining: 0,
      label: diff === 0 ? '0' : `+${Math.abs(diff)}`,
      fulfilled: true,
    };
  }
  return {
    remaining: diff,
    label: `-${diff}`,
    fulfilled: false,
  };
}

export function OverviewView({
  applicants,
  leads,
  activeYear,
  availableYears,
  loading,
  onNavigate,
  onOpenNewApplicant,
  onOpenNewLead,
  onEditApplicant,
  onChangeStatus,
  quotaVersion = 0,
  onQuotaSaved,
}: OverviewViewProps) {
  const [targets, setTargets] = useState<PsbQuotaTargets>(() =>
    loadQuotaTargetsForYear(activeYear, availableYears)
  );
  const [quotaModalOpen, setQuotaModalOpen] = useState(false);
  const [drilldown, setDrilldown] = useState<{
    title: string;
    itemIds: string[];
    trackHint: 'internal' | 'external';
  } | null>(null);

  const openDrilldown = (
    title: string,
    items: Applicant[],
    trackHint: 'internal' | 'external'
  ) => {
    setDrilldown({
      title,
      itemIds: items.map((item) => item.id),
      trackHint,
    });
  };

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

  // Active incoming count (exclude mengundurkan_diri so quota tracking reflects real seats filled)
  const isActiveSeat = (a: Applicant) => a.status !== 'mengundurkan_diri';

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

  const doubtAndWithdrawn = applicants.filter(
    (a) => a.status === 'ragu' || a.status === 'mengundurkan_diri'
  );

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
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

  const smpShortageTotal = calcShortage(targetSmpTotal, activeEksSmp.total);
  const smaShortageTotal = calcShortage(targetSmaTotal, activeTotalSma.total);

  const isEmpty = applicants.length === 0 && leads.length === 0;

  return (
    <div className="space-y-5">
      {isEmpty && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Belum Ada Data Pendaftar untuk{' '}
              {activeYear === 'ALL' ? 'Semua TA' : `TA ${activeYear}`}
            </h2>
            <p className="text-xs text-slate-600 max-w-2xl">
              Target kuota per jenjang & gender sudah tampil di bawah. Mulai tambahkan pendaftar internal kelas 9, pendaftar eksternal SMP/SMA, atau kontak leads wali santri baru.
            </p>
          </div>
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
        </div>
      )}

      {/* COMPACT DISPLAY-ONLY TARGET SUMMARY STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {/* Card 1: Target & Masuk Seluruh */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          <div className="px-3 py-1.5 bg-teal-50 border-b border-teal-100 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-wide text-teal-800 uppercase">
              Target Seluruh PSB
            </span>
            <span className="text-[11px] font-mono tabular-nums font-bold text-teal-800">
              {formatPercent(activeAll.total, targetAllTotal)}
            </span>
          </div>
          <div className="p-2.5 space-y-1.5">
            <div className="grid grid-cols-3 border border-slate-200 rounded-md overflow-hidden text-center">
              <div className="py-1 px-1.5 bg-slate-50 border-r border-slate-200">
                <div className="text-[10px] font-semibold text-slate-500 uppercase">
                  Target
                </div>
                <div className="text-sm sm:text-base font-bold text-slate-900 font-mono tabular-nums leading-tight">
                  {targetAllTotal}
                </div>
              </div>
              <div className="py-1 px-1.5 bg-emerald-50/70 border-r border-slate-200">
                <div className="text-[10px] font-semibold text-emerald-700 uppercase">
                  Masuk
                </div>
                <div className="text-sm sm:text-base font-bold text-emerald-700 font-mono tabular-nums leading-tight">
                  {activeAll.total}
                </div>
              </div>
              <div className="py-1 px-1.5 bg-amber-50/70">
                <div className="text-[10px] font-semibold text-amber-800 uppercase">
                  Kurang
                </div>
                <div
                  className={`text-sm sm:text-base font-bold font-mono tabular-nums leading-tight ${
                    allShortageTotal.fulfilled
                      ? 'text-emerald-700'
                      : 'text-red-700'
                  }`}
                >
                  {allShortageTotal.label}
                </div>
              </div>
            </div>
            <div className="text-[11px] text-slate-600 font-mono tabular-nums flex items-center justify-between">
              <span>
                P: {activeAll.putra}/{targetAllPutra} ({allShortagePutra.label})
              </span>
              <span>
                Pi: {activeAll.putri}/{targetAllPutri} ({allShortagePutri.label})
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: SMP IT Eksternal per Gender */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          <div className="px-3 py-1.5 bg-sky-50 border-b border-sky-100 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-wide text-sky-800 uppercase">
              SMP IT (Eksternal)
            </span>
            <span className="text-[11px] font-mono tabular-nums font-bold text-sky-800">
              {formatPercent(activeEksSmp.total, targetSmpTotal)}
            </span>
          </div>
          <div className="p-2.5 space-y-1.5">
            <div className="grid grid-cols-3 border border-slate-200 rounded-md overflow-hidden text-center">
              <div className="py-1 px-1.5 bg-slate-50 border-r border-slate-200">
                <div className="text-[10px] font-semibold text-slate-500 uppercase">
                  Target
                </div>
                <div className="text-sm sm:text-base font-bold text-slate-900 font-mono tabular-nums leading-tight">
                  {targetSmpTotal}
                </div>
              </div>
              <div className="py-1 px-1.5 bg-sky-50/70 border-r border-slate-200">
                <div className="text-[10px] font-semibold text-sky-700 uppercase">
                  Masuk
                </div>
                <div className="text-sm sm:text-base font-bold text-sky-700 font-mono tabular-nums leading-tight">
                  {activeEksSmp.total}
                </div>
              </div>
              <div className="py-1 px-1.5 bg-amber-50/70">
                <div className="text-[10px] font-semibold text-amber-800 uppercase">
                  Kurang
                </div>
                <div
                  className={`text-sm sm:text-base font-bold font-mono tabular-nums leading-tight ${
                    smpShortageTotal.fulfilled
                      ? 'text-emerald-700'
                      : 'text-red-700'
                  }`}
                >
                  {smpShortageTotal.label}
                </div>
              </div>
            </div>
            <div className="text-[11px] text-slate-600 font-mono tabular-nums flex items-center justify-between">
              <span>
                P: {activeEksSmp.putra}/{targets.eksternalSmp.putra} (
                {calcShortage(targets.eksternalSmp.putra, activeEksSmp.putra).label})
              </span>
              <span>
                Pi: {activeEksSmp.putri}/{targets.eksternalSmp.putri} (
                {calcShortage(targets.eksternalSmp.putri, activeEksSmp.putri).label})
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: SMA IT (Internal + Eksternal) per Gender */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          <div className="px-3 py-1.5 bg-indigo-50 border-b border-indigo-100 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-wide text-indigo-800 uppercase">
              SMA IT (Int + Eks)
            </span>
            <span className="text-[11px] font-mono tabular-nums font-bold text-indigo-800">
              {formatPercent(activeTotalSma.total, targetSmaTotal)}
            </span>
          </div>
          <div className="p-2.5 space-y-1.5">
            <div className="grid grid-cols-3 border border-slate-200 rounded-md overflow-hidden text-center">
              <div className="py-1 px-1.5 bg-slate-50 border-r border-slate-200">
                <div className="text-[10px] font-semibold text-slate-500 uppercase">
                  Target
                </div>
                <div className="text-sm sm:text-base font-bold text-slate-900 font-mono tabular-nums leading-tight">
                  {targetSmaTotal}
                </div>
              </div>
              <div className="py-1 px-1.5 bg-indigo-50/70 border-r border-slate-200">
                <div className="text-[10px] font-semibold text-indigo-700 uppercase">
                  Masuk
                </div>
                <div className="text-sm sm:text-base font-bold text-indigo-700 font-mono tabular-nums leading-tight">
                  {activeTotalSma.total}
                </div>
              </div>
              <div className="py-1 px-1.5 bg-amber-50/70">
                <div className="text-[10px] font-semibold text-amber-800 uppercase">
                  Kurang
                </div>
                <div
                  className={`text-sm sm:text-base font-bold font-mono tabular-nums leading-tight ${
                    smaShortageTotal.fulfilled
                      ? 'text-emerald-700'
                      : 'text-red-700'
                  }`}
                >
                  {smaShortageTotal.label}
                </div>
              </div>
            </div>
            <div className="text-[11px] text-slate-600 font-mono tabular-nums flex items-center justify-between">
              <span>
                P: {activeTotalSma.putra}/{targetSmaPutra} (
                {calcShortage(targetSmaPutra, activeTotalSma.putra).label})
              </span>
              <span>
                Pi: {activeTotalSma.putri}/{targetSmaPutri} (
                {calcShortage(targetSmaPutri, activeTotalSma.putri).label})
              </span>
            </div>
          </div>
        </div>

        {/* Card 4: Kontak Leads Masuk */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          <div className="px-3 py-1.5 bg-purple-50 border-b border-purple-100 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-wide text-purple-800 uppercase">
              Kontak Leads Masuk
            </span>
            <button
              type="button"
              onClick={() => onNavigate('leads')}
              className="text-[11px] font-bold text-purple-800 hover:text-purple-950 cursor-pointer"
            >
              Buka →
            </button>
          </div>
          <div className="p-2.5 space-y-1.5">
            <div className="grid grid-cols-3 border border-slate-200 rounded-md overflow-hidden text-center">
              <div className="py-1 px-1.5 bg-emerald-50/70 border-r border-slate-200">
                <div className="text-[10px] font-semibold text-emerald-700 uppercase">
                  Baru
                </div>
                <div className="text-sm sm:text-base font-bold text-emerald-700 font-mono tabular-nums leading-tight">
                  {leadCounts.kontak_baru}
                </div>
              </div>
              <div className="py-1 px-1.5 bg-amber-50/70 border-r border-slate-200">
                <div className="text-[10px] font-semibold text-amber-800 uppercase">
                  Lama
                </div>
                <div className="text-sm sm:text-base font-bold text-amber-800 font-mono tabular-nums leading-tight">
                  {leadCounts.kontak_lama_bertanya}
                </div>
              </div>
              <div className="py-1 px-1.5 bg-sky-50/70">
                <div className="text-[10px] font-semibold text-sky-800 uppercase">
                  Wali Lagi
                </div>
                <div className="text-sm sm:text-base font-bold text-sky-800 font-mono tabular-nums leading-tight">
                  {leadCounts.wali_santri_mendaftar_kembali}
                </div>
              </div>
            </div>
            <div className="text-[11px] text-slate-600 font-mono tabular-nums flex items-center justify-between">
              <span>Total: {leads.length}</span>
              <span>
                Jadi Pendaftar:{' '}
                {leads.filter((l) => l.followUpStatus === 'dikonversi').length}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* COMPACT TARGET KUOTA, SUDAH MASUK & SISA KURANG MATRIX */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 className="text-xs sm:text-sm font-bold tracking-wide text-slate-800 uppercase">
              Target Kuota, Jumlah Masuk & Sisa Kurang PSB ·{' '}
              {activeYear === 'ALL' ? 'Semua TA' : `TA ${activeYear}`}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Rincian target per jenjang & gender dikurangi pendaftar aktif masuk (tidak termasuk mengundurkan diri)
            </p>
          </div>
          {activeYear !== 'ALL' && (
            <button
              type="button"
              onClick={() => setQuotaModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Atur Target Kuota</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full border-separate border-spacing-0 text-xs">
            <thead>
              <tr className="bg-slate-50 text-[10px] font-bold tracking-wide text-slate-700 uppercase">
                <th
                  rowSpan={2}
                  className="sticky left-0 z-20 bg-slate-50 border-b border-r border-slate-200 py-1.5 px-2.5 text-center min-w-[125px] sm:min-w-[155px] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]"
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
                  className="border-b border-r border-slate-200 py-1.5 px-1.5 text-center bg-purple-50/70 text-purple-900"
                >
                  Akhwat (Putri)
                </th>
                <th
                  colSpan={4}
                  className="border-b border-slate-200 py-1.5 px-1.5 text-center bg-slate-100 text-slate-900"
                >
                  Keseluruhan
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
                <th className="border-b border-r border-slate-200 py-1 px-1.5 text-center">
                  Krg
                </th>
                <th className="border-b border-r border-slate-200 py-1 px-1.5 text-center">
                  Tgt
                </th>
                <th className="border-b border-r border-slate-200 py-1 px-1.5 text-center">
                  Msk
                </th>
                <th className="border-b border-r border-slate-200 py-1 px-1.5 text-center">
                  Krg
                </th>
                <th className="border-b border-slate-200 py-1 px-1.5 text-center">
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
                const rowActiveList =
                  row.key === 'eks_smp'
                    ? externalSmpList.filter(isActiveSeat)
                    : row.key === 'int_sma'
                      ? internalList.filter(isActiveSeat)
                      : row.key === 'eks_sma'
                        ? externalSmaList.filter(isActiveSeat)
                        : [...internalList, ...externalSmaList].filter(isActiveSeat);
                const rowTrackHint: 'internal' | 'external' =
                  row.key === 'int_sma' ? 'internal' : 'external';
                return (
                  <tr
                    key={row.key}
                    className={
                      isSubtotal ? 'bg-indigo-50/25 font-semibold' : 'hover:bg-slate-50/60'
                    }
                  >
                    <td
                      className={`sticky left-0 z-10 border-b border-r border-slate-200 py-1.5 px-2.5 text-center text-[11px] font-bold uppercase tracking-wide shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] ${row.cellStyle}`}
                    >
                      {row.label}
                    </td>
                    {/* Ikhwan */}
                    <td className="border-b border-r border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums text-slate-700">
                      {row.target.putra}
                    </td>
                    <td className="border-b border-r border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums font-bold text-teal-700">
                      <button
                        type="button"
                        onClick={() =>
                          openDrilldown(
                            `Masuk Aktif · ${row.label} (Ikhwan)`,
                            rowActiveList.filter((a) => a.gender === 'Putra'),
                            rowTrackHint
                          )
                        }
                        className="underline decoration-dotted underline-offset-4 hover:text-teal-950 cursor-pointer"
                        title="Klik untuk melihat daftar nama"
                      >
                        {row.masuk.putra}
                      </button>
                    </td>
                    <td
                      className={`border-b border-r border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums font-bold ${
                        sPutra.fulfilled
                          ? 'bg-emerald-50/60 text-emerald-700'
                          : 'bg-amber-50/60 text-red-700'
                      }`}
                    >
                      {sPutra.label}
                    </td>
                    {/* Akhwat */}
                    <td className="border-b border-r border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums text-slate-700">
                      {row.target.putri}
                    </td>
                    <td className="border-b border-r border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums font-bold text-teal-700">
                      <button
                        type="button"
                        onClick={() =>
                          openDrilldown(
                            `Masuk Aktif · ${row.label} (Akhwat)`,
                            rowActiveList.filter((a) => a.gender === 'Putri'),
                            rowTrackHint
                          )
                        }
                        className="underline decoration-dotted underline-offset-4 hover:text-teal-950 cursor-pointer"
                        title="Klik untuk melihat daftar nama"
                      >
                        {row.masuk.putri}
                      </button>
                    </td>
                    <td
                      className={`border-b border-r border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums font-bold ${
                        sPutri.fulfilled
                          ? 'bg-emerald-50/60 text-emerald-700'
                          : 'bg-amber-50/60 text-red-700'
                      }`}
                    >
                      {sPutri.label}
                    </td>
                    {/* Total */}
                    <td className="border-b border-r border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums font-semibold text-slate-800">
                      {row.target.total}
                    </td>
                    <td className="border-b border-r border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums font-bold text-teal-800">
                      <button
                        type="button"
                        onClick={() =>
                          openDrilldown(
                            `Masuk Aktif · ${row.label} (Total)`,
                            rowActiveList,
                            rowTrackHint
                          )
                        }
                        className="underline decoration-dotted underline-offset-4 hover:text-teal-950 cursor-pointer"
                        title="Klik untuk melihat daftar nama"
                      >
                        {row.masuk.total}
                      </button>
                    </td>
                    <td
                      className={`border-b border-r border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums font-bold ${
                        sTotal.fulfilled
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-red-50/70 text-red-700'
                      }`}
                    >
                      {sTotal.label}
                    </td>
                    <td className="border-b border-slate-200 py-1.5 px-1.5 text-center font-mono tabular-nums font-bold text-teal-700">
                      {formatPercent(row.masuk.total, row.target.total)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-900 text-white text-[11px] font-bold">
                <td className="sticky left-0 z-10 bg-slate-900 border-r border-slate-700 py-2 px-2.5 text-center uppercase tracking-wide shadow-[2px_0_6px_-2px_rgba(0,0,0,0.35)]">
                  Total Seluruh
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
                <td className="border-r border-slate-700 py-2 px-1.5 text-center font-mono tabular-nums text-amber-300">
                  {allShortagePutri.label}
                </td>
                <td className="border-r border-slate-700 py-2 px-1.5 text-center font-mono tabular-nums">
                  {targetAllTotal}
                </td>
                <td className="border-r border-slate-700 py-2 px-1.5 text-center font-mono tabular-nums text-emerald-300">
                  {activeAll.total}
                </td>
                <td className="border-r border-slate-700 py-2 px-1.5 text-center font-mono tabular-nums text-amber-300">
                  {allShortageTotal.label}
                </td>
                <td className="py-2 px-1.5 text-center font-mono tabular-nums text-teal-300">
                  {formatPercent(activeAll.total, targetAllTotal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* REKAP & GRAFIK PENDAFTARAN PER BULAN */}
      <MonthlyRegistrationRecap
        applicants={applicants}
        activeYear={activeYear}
        availableYears={availableYears}
      />

      {/* REKAP INTERNAL IX SMP — Structured Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 lg:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold tracking-wide text-slate-800 uppercase">
              Rekap Internal IX SMP
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Santri kelas 9 Putra (Ikhwan) & Putri (Akhwat) SMP IT menuju SMA IT · Klik angka untuk lihat daftar
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenNewApplicant('internal_sma')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Internal</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('internal')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
            >
              <span>Detail</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="bg-slate-50 text-xs font-bold tracking-wide text-slate-700 uppercase">
                <th className="sticky left-0 z-20 bg-slate-50 border-b border-r border-slate-200 py-3 px-4 text-center min-w-[140px] sm:w-56 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                  Status
                </th>
                <th className="border-b border-r border-slate-200 py-3 px-4 text-center">
                  Ikhwan
                </th>
                <th className="border-b border-r border-slate-200 py-3 px-4 text-center">
                  Akhwat
                </th>
                <th className="border-b border-r border-slate-200 py-3 px-4 text-center">
                  Total
                </th>
                <th className="border-b border-slate-200 py-3 px-4 text-center">
                  Percent
                </th>
              </tr>
            </thead>
            <tbody>
              {rekapRows
                .filter((row) => row.status !== 'tes_seleksi')
                .map((row) => {
                  const list = internalList.filter((a) => a.status === row.status);
                  const putraList = list.filter((a) => a.gender === 'Putra');
                  const putriList = list.filter((a) => a.gender === 'Putri');
                  const split = countByGender(list);
                return (
                  <tr key={row.status} className="hover:bg-slate-50/60">
                    <td
                      className={`sticky left-0 z-10 border-b border-r border-slate-200 py-3 px-4 text-center text-xs font-bold tracking-wide uppercase shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] ${row.cellStyle}`}
                    >
                      {row.internalLabel}
                    </td>
                    <td className="border-b border-r border-slate-200 py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          openDrilldown(
                            `Internal IX SMP — ${row.internalLabel} (Ikhwan)`,
                            putraList,
                            'internal'
                          )
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          split.putra > 0
                            ? 'text-teal-700 hover:text-teal-900'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                        title="Klik untuk melihat daftar nama"
                      >
                        {split.putra}
                      </button>
                    </td>
                    <td className="border-b border-r border-slate-200 py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          openDrilldown(
                            `Internal IX SMP — ${row.internalLabel} (Akhwat)`,
                            putriList,
                            'internal'
                          )
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          split.putri > 0
                            ? 'text-teal-700 hover:text-teal-900'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                        title="Klik untuk melihat daftar nama"
                      >
                        {split.putri}
                      </button>
                    </td>
                    <td className="border-b border-r border-slate-200 py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          openDrilldown(
                            `Internal IX SMP — ${row.internalLabel} (Semua)`,
                            list,
                            'internal'
                          )
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          split.total > 0
                            ? 'text-teal-800 hover:text-teal-950'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                        title="Klik untuk melihat daftar nama"
                      >
                        {split.total}
                      </button>
                    </td>
                    <td className="border-b border-slate-200 py-3 px-4 text-center font-mono tabular-nums font-bold text-teal-700">
                      {formatPercent(split.total, internalSummary.total)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 text-xs font-bold text-slate-900">
                <td className="sticky left-0 z-10 bg-slate-50 border-r border-slate-200 py-2.5 px-4 text-center uppercase tracking-wide shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                  Total Internal
                </td>
                <td className="border-r border-slate-200 py-2.5 px-4 text-center font-mono tabular-nums">
                  <button
                    type="button"
                    onClick={() =>
                      openDrilldown(
                        'Total Internal IX SMP — Ikhwan',
                        internalList.filter((a) => a.gender === 'Putra'),
                        'internal'
                      )
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-800 cursor-pointer"
                    title="Klik untuk melihat daftar nama"
                  >
                    {internalSummary.putra}
                  </button>
                </td>
                <td className="border-r border-slate-200 py-2.5 px-4 text-center font-mono tabular-nums">
                  <button
                    type="button"
                    onClick={() =>
                      openDrilldown(
                        'Total Internal IX SMP — Akhwat',
                        internalList.filter((a) => a.gender === 'Putri'),
                        'internal'
                      )
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-800 cursor-pointer"
                    title="Klik untuk melihat daftar nama"
                  >
                    {internalSummary.putri}
                  </button>
                </td>
                <td className="border-r border-slate-200 py-2.5 px-4 text-center font-mono tabular-nums text-teal-800">
                  <button
                    type="button"
                    onClick={() =>
                      openDrilldown(
                        'Total Seluruh Internal IX SMP',
                        internalList,
                        'internal'
                      )
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-950 cursor-pointer"
                    title="Klik untuk melihat daftar nama"
                  >
                    {internalSummary.total}
                  </button>
                </td>
                <td className="py-2.5 px-4 text-center font-mono tabular-nums">
                  {internalSummary.total > 0 ? '100.0%' : '0.0%'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* REKAP EKSTERNAL — Structured 9-Column Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 lg:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold tracking-wide text-slate-800 uppercase">
              Rekap Eksternal
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pendaftar umum jenjang SMP IT & SMA IT berdasarkan Putra (Ikhwan) dan Putri (Akhwat) · Klik angka untuk lihat daftar
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenNewApplicant('eksternal_smp')}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Eksternal SMP</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenNewApplicant('eksternal_sma')}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Eksternal SMA</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('external')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer ml-1"
            >
              <span>Detail</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="bg-slate-50 text-xs font-bold tracking-wide text-slate-700 uppercase">
                <th className="sticky left-0 z-20 bg-slate-50 border-b border-r border-slate-200 py-3 px-4 text-center min-w-[145px] sm:min-w-[170px] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                  Status
                </th>
                <th className="border-b border-r border-slate-200 py-2.5 px-3 text-center leading-tight bg-sky-50/70 text-sky-900">
                  Ikhwan
                  <br />
                  SMP
                </th>
                <th className="border-b border-r border-slate-200 py-2.5 px-3 text-center leading-tight bg-sky-50/70 text-sky-900">
                  Akhwat
                  <br />
                  SMP
                </th>
                <th className="border-b border-r border-slate-200 py-2.5 px-3 text-center leading-tight bg-sky-100/70 text-sky-950">
                  Jumlah
                  <br />
                  SMP
                </th>
                <th className="border-b border-r border-slate-200 py-2.5 px-3 text-center leading-tight bg-teal-50/70 text-teal-900">
                  Ikhwan
                  <br />
                  SMA
                </th>
                <th className="border-b border-r border-slate-200 py-2.5 px-3 text-center leading-tight bg-teal-50/70 text-teal-900">
                  Akhwat
                  <br />
                  SMA
                </th>
                <th className="border-b border-r border-slate-200 py-2.5 px-3 text-center leading-tight bg-teal-100/70 text-teal-950">
                  Jumlah
                  <br />
                  SMA
                </th>
                <th className="border-b border-r border-slate-200 py-3 px-3 text-center">
                  Total
                </th>
                <th className="border-b border-slate-200 py-3 px-3 text-center">
                  Percent
                </th>
              </tr>
            </thead>
            <tbody>
              {rekapRows.map((row) => {
                const smpList = externalSmpList.filter(
                  (a) => a.status === row.status
                );
                const smaList = externalSmaList.filter(
                  (a) => a.status === row.status
                );
                const smpPutraList = smpList.filter((a) => a.gender === 'Putra');
                const smpPutriList = smpList.filter((a) => a.gender === 'Putri');
                const smaPutraList = smaList.filter((a) => a.gender === 'Putra');
                const smaPutriList = smaList.filter((a) => a.gender === 'Putri');
                const combinedRowList = [...smpList, ...smaList];
                const smpSplit = countByGender(smpList);
                const smaSplit = countByGender(smaList);
                const rowTotal = smpSplit.total + smaSplit.total;
                return (
                  <tr key={row.status} className="hover:bg-slate-50/60">
                    <td
                      className={`sticky left-0 z-10 border-b border-r border-slate-200 py-3 px-4 text-center text-xs font-bold tracking-wide uppercase shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] ${row.cellStyle}`}
                    >
                      {row.externalLabel}
                    </td>
                    <td className="border-b border-r border-slate-200 py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          openDrilldown(
                            `Eksternal SMP IT — ${row.externalLabel} (Ikhwan)`,
                            smpPutraList,
                            'external'
                          )
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          smpSplit.putra > 0
                            ? 'text-teal-700 hover:text-teal-900'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                        title="Klik untuk melihat daftar nama"
                      >
                        {smpSplit.putra}
                      </button>
                    </td>
                    <td className="border-b border-r border-slate-200 py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          openDrilldown(
                            `Eksternal SMP IT — ${row.externalLabel} (Akhwat)`,
                            smpPutriList,
                            'external'
                          )
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          smpSplit.putri > 0
                            ? 'text-teal-700 hover:text-teal-900'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                        title="Klik untuk melihat daftar nama"
                      >
                        {smpSplit.putri}
                      </button>
                    </td>
                    <td className="border-b border-r border-slate-200 py-3 px-3 text-center bg-sky-50/40">
                      <button
                        type="button"
                        onClick={() =>
                          openDrilldown(
                            `Eksternal SMP IT — ${row.externalLabel} (Jumlah SMP)`,
                            smpList,
                            'external'
                          )
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          smpSplit.total > 0
                            ? 'text-sky-900 hover:text-sky-950'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                        title="Klik untuk melihat daftar nama"
                      >
                        {smpSplit.total}
                      </button>
                    </td>
                    <td className="border-b border-r border-slate-200 py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          openDrilldown(
                            `Eksternal SMA IT — ${row.externalLabel} (Ikhwan)`,
                            smaPutraList,
                            'external'
                          )
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          smaSplit.putra > 0
                            ? 'text-teal-700 hover:text-teal-900'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                        title="Klik untuk melihat daftar nama"
                      >
                        {smaSplit.putra}
                      </button>
                    </td>
                    <td className="border-b border-r border-slate-200 py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          openDrilldown(
                            `Eksternal SMA IT — ${row.externalLabel} (Akhwat)`,
                            smaPutriList,
                            'external'
                          )
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          smaSplit.putri > 0
                            ? 'text-teal-700 hover:text-teal-900'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                        title="Klik untuk melihat daftar nama"
                      >
                        {smaSplit.putri}
                      </button>
                    </td>
                    <td className="border-b border-r border-slate-200 py-3 px-3 text-center bg-teal-50/40">
                      <button
                        type="button"
                        onClick={() =>
                          openDrilldown(
                            `Eksternal SMA IT — ${row.externalLabel} (Jumlah SMA)`,
                            smaList,
                            'external'
                          )
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          smaSplit.total > 0
                            ? 'text-teal-900 hover:text-teal-950'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                        title="Klik untuk melihat daftar nama"
                      >
                        {smaSplit.total}
                      </button>
                    </td>
                    <td className="border-b border-r border-slate-200 py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          openDrilldown(
                            `Eksternal SMP + SMA — ${row.externalLabel}`,
                            combinedRowList,
                            'external'
                          )
                        }
                        className={`font-mono tabular-nums font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          rowTotal > 0
                            ? 'text-slate-900 hover:text-teal-800'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                        title="Klik untuk melihat daftar nama"
                      >
                        {rowTotal}
                      </button>
                    </td>
                    <td className="border-b border-slate-200 py-3 px-3 text-center font-mono tabular-nums font-bold text-teal-700">
                      {formatPercent(rowTotal, externalSummary.total)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 text-xs font-bold text-slate-900">
                <td className="sticky left-0 z-10 bg-slate-50 border-r border-slate-200 py-2.5 px-4 text-center uppercase tracking-wide shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                  Total Eksternal
                </td>
                <td className="border-r border-slate-200 py-2.5 px-3 text-center font-mono tabular-nums">
                  <button
                    type="button"
                    onClick={() =>
                      openDrilldown(
                        'Total Eksternal SMP IT — Ikhwan',
                        externalSmpList.filter((a) => a.gender === 'Putra'),
                        'external'
                      )
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-800 cursor-pointer"
                    title="Klik untuk melihat daftar nama"
                  >
                    {externalSmpSummary.putra}
                  </button>
                </td>
                <td className="border-r border-slate-200 py-2.5 px-3 text-center font-mono tabular-nums">
                  <button
                    type="button"
                    onClick={() =>
                      openDrilldown(
                        'Total Eksternal SMP IT — Akhwat',
                        externalSmpList.filter((a) => a.gender === 'Putri'),
                        'external'
                      )
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-800 cursor-pointer"
                    title="Klik untuk melihat daftar nama"
                  >
                    {externalSmpSummary.putri}
                  </button>
                </td>
                <td className="border-r border-slate-200 py-2.5 px-3 text-center font-mono tabular-nums bg-sky-50/70 text-sky-900">
                  <button
                    type="button"
                    onClick={() =>
                      openDrilldown(
                        'Total Seluruh Eksternal SMP IT',
                        externalSmpList,
                        'external'
                      )
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-sky-950 cursor-pointer"
                    title="Klik untuk melihat daftar nama"
                  >
                    {externalSmpSummary.total}
                  </button>
                </td>
                <td className="border-r border-slate-200 py-2.5 px-3 text-center font-mono tabular-nums">
                  <button
                    type="button"
                    onClick={() =>
                      openDrilldown(
                        'Total Eksternal SMA IT — Ikhwan',
                        externalSmaList.filter((a) => a.gender === 'Putra'),
                        'external'
                      )
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-800 cursor-pointer"
                    title="Klik untuk melihat daftar nama"
                  >
                    {externalSmaSummary.putra}
                  </button>
                </td>
                <td className="border-r border-slate-200 py-2.5 px-3 text-center font-mono tabular-nums">
                  <button
                    type="button"
                    onClick={() =>
                      openDrilldown(
                        'Total Eksternal SMA IT — Akhwat',
                        externalSmaList.filter((a) => a.gender === 'Putri'),
                        'external'
                      )
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-800 cursor-pointer"
                    title="Klik untuk melihat daftar nama"
                  >
                    {externalSmaSummary.putri}
                  </button>
                </td>
                <td className="border-r border-slate-200 py-2.5 px-3 text-center font-mono tabular-nums bg-teal-50/70 text-teal-900">
                  <button
                    type="button"
                    onClick={() =>
                      openDrilldown(
                        'Total Seluruh Eksternal SMA IT',
                        externalSmaList,
                        'external'
                      )
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-950 cursor-pointer"
                    title="Klik untuk melihat daftar nama"
                  >
                    {externalSmaSummary.total}
                  </button>
                </td>
                <td className="border-r border-slate-200 py-2.5 px-3 text-center font-mono tabular-nums text-slate-900">
                  <button
                    type="button"
                    onClick={() =>
                      openDrilldown(
                        'Total Seluruh Pendaftar Eksternal',
                        externalList,
                        'external'
                      )
                    }
                    className="underline decoration-dotted underline-offset-4 hover:text-teal-800 cursor-pointer"
                    title="Klik untuk melihat daftar nama"
                  >
                    {externalSummary.total}
                  </button>
                </td>
                <td className="py-2.5 px-3 text-center font-mono tabular-nums">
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
                Alasan Ragu-ragu & Mengundurkan Diri
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Catatan evaluasi dari jalur internal maupun eksternal
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pipeline')}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
            >
              Lihat Semua ({doubtAndWithdrawn.length})
            </button>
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
                  {doubtAndWithdrawn.slice(0, 5).map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 align-top">
                        <div className="font-semibold text-slate-900">
                          {item.fullName}
                        </div>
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

        {/* Rekap Kategori Kontak Leads */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Rekap Kategori Kontak Leads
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

          <div className="divide-y divide-slate-100">
            {leadCategories.map((cat) => {
              const count = leadCounts[cat];
              const pct =
                leads.length > 0 ? Math.round((count / leads.length) * 100) : 0;
              return (
                <div
                  key={cat}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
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

          <button
            type="button"
            onClick={onOpenNewLead}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Input Kontak Lead Baru</span>
          </button>
        </div>
      </div>

      <QuotaTargetModal
        open={quotaModalOpen}
        academicYearLabel={
          activeYear === 'ALL' ? DEFAULT_ACADEMIC_YEAR : activeYear
        }
        targets={targets}
        onClose={() => setQuotaModalOpen(false)}
        onSave={handleSaveTargets}
      />

      {(() => {
        const activeDrillItems = drilldown
          ? drilldown.itemIds
              .map((id) => applicants.find((a) => a.id === id))
              .filter((a): a is Applicant => Boolean(a))
          : [];
        return (
          <RecapDrilldownModal
            open={Boolean(drilldown)}
            title={drilldown?.title || ''}
            subtitle={`${activeDrillItems.length} calon santri · ${
              activeYear === 'ALL' ? 'Semua TA' : `TA ${activeYear}`
            }`}
            items={activeDrillItems}
            trackHint={drilldown?.trackHint || 'internal'}
            onClose={() => setDrilldown(null)}
            onNavigate={onNavigate}
            onEditApplicant={onEditApplicant}
            onChangeStatus={onChangeStatus}
          />
        );
      })()}
    </div>
  );
}
