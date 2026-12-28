import { useEffect, useMemo, useState } from 'react';
import { BarChart3, Calendar } from 'lucide-react';
import { Applicant } from '../types/psb';

interface MonthlyRegistrationRecapProps {
  applicants: Applicant[];
  activeYear: string;
  availableYears?: string[];
  onInspectApplicants?: (payload: {
    title: string;
    subtitle: string;
    navigateTo: 'internal' | 'external';
    items: Applicant[];
  }) => void;
}

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const MONTH_LONG_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function resolveApplicantMonthKey(a: Applicant): string {
  const reg = (a.registrationDate || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(reg)) {
    return reg.slice(0, 7);
  }
  if (a.createdAt) {
    return a.createdAt.toDate().toISOString().slice(0, 7);
  }
  return new Date().toISOString().slice(0, 7);
}

interface MonthBucket {
  monthKey: string; // YYYY-MM
  shortLabel: string;
  longLabel: string;
  internalSma: number;
  eksternalSmp: number;
  eksternalSma: number;
  total: number;
  diterima: number;
  ragu: number;
  proses: number;
  mengundurkanDiri: number;
  netActive: number;
  externalTotal: number;
  externalDiterima: number;
  externalRagu: number;
  externalProses: number;
  externalMundur: number;
  externalNetActive: number;
  items: Applicant[];
}

function parseTaStartYear(ta: string): number | null {
  if (!/^\d{4}\/\d{4}$/.test(ta.trim())) return null;
  const num = Number(ta.trim().slice(0, 4));
  return Number.isFinite(num) ? num : null;
}

export function MonthlyRegistrationRecap({
  applicants,
  activeYear,
  availableYears = [],
  onInspectApplicants,
}: MonthlyRegistrationRecapProps) {
  const preferredMode = useMemo(() => {
    const activeStart = parseTaStartYear(activeYear);
    if (activeStart !== null) {
      return `PSB_${activeStart}`;
    }
    return 'ALL_RECORDED';
  }, [activeYear]);

  const [periodMode, setPeriodMode] = useState<string>(preferredMode);
  const [showAllMonths, setShowAllMonths] = useState(false);

  useEffect(() => {
    setPeriodMode(preferredMode);
  }, [preferredMode]);

  const periodOptions = useMemo(() => {
    const taStartYears = new Set<number>();
    const calYears = new Set<number>();

    const activeStart = parseTaStartYear(activeYear);
    if (activeStart !== null) {
      taStartYears.add(activeStart);
      calYears.add(activeStart - 1);
      calYears.add(activeStart);
    }

    for (const yrStr of availableYears) {
      const s = parseTaStartYear(yrStr);
      if (s !== null) {
        taStartYears.add(s);
      }
    }

    for (const a of applicants) {
      const taStart = parseTaStartYear(a.academicYear);
      if (taStart !== null) {
        taStartYears.add(taStart);
      }
      const mk = resolveApplicantMonthKey(a);
      const yr = Number(mk.slice(0, 4));
      const mo = Number(mk.slice(5, 7));
      if (Number.isFinite(yr) && Number.isFinite(mo)) {
        calYears.add(yr);
        taStartYears.add(mo >= 7 ? yr + 1 : yr);
      }
    }

    if (taStartYears.size === 0) {
      const nowY = new Date().getFullYear();
      const nowM = new Date().getMonth() + 1;
      const defaultStart = nowM >= 7 ? nowY + 1 : nowY;
      taStartYears.add(defaultStart);
      calYears.add(defaultStart - 1);
      calYears.add(defaultStart);
    }

    const opts: Array<{ value: string; label: string }> = [];
    Array.from(taStartYears)
      .sort((a, b) => b - a)
      .forEach((taStart) => {
        opts.push({
          value: `PSB_${taStart}`,
          label: `Sep ${taStart - 1} – Jun ${taStart} (TA ${taStart}/${taStart + 1})`,
        });
      });

    opts.push({
      value: 'ALL_RECORDED',
      label: 'Semua Bulan Tercatat',
    });

    Array.from(calYears)
      .sort((a, b) => b - a)
      .forEach((y) => {
        opts.push({
          value: `CAL_${y}`,
          label: `Kalender Jan – Des ${y}`,
        });
      });

    return opts;
  }, [applicants, activeYear, availableYears]);

  const effectiveMode = periodOptions.some((o) => o.value === periodMode)
    ? periodMode
    : periodOptions[0]?.value || 'ALL_RECORDED';

  const buckets = useMemo<MonthBucket[]>(() => {
    const dataMap = new Map<string, Applicant[]>();
    for (const a of applicants) {
      const mk = resolveApplicantMonthKey(a);
      const list = dataMap.get(mk) || [];
      list.push(a);
      dataMap.set(mk, list);
    }

    let monthKeys: string[] = [];
    if (effectiveMode.startsWith('PSB_')) {
      const taStart = Number(effectiveMode.replace('PSB_', ''));
      const openYear = taStart - 1;
      for (let m = 9; m <= 12; m += 1) {
        monthKeys.push(`${openYear}-${String(m).padStart(2, '0')}`);
      }
      for (let m = 1; m <= 6; m += 1) {
        monthKeys.push(`${taStart}-${String(m).padStart(2, '0')}`);
      }
    } else if (effectiveMode.startsWith('CAL_')) {
      const y = Number(effectiveMode.replace('CAL_', ''));
      for (let m = 1; m <= 12; m += 1) {
        monthKeys.push(`${y}-${String(m).padStart(2, '0')}`);
      }
    } else {
      monthKeys = Array.from(dataMap.keys()).sort((a, b) => a.localeCompare(b));
    }

    return monthKeys.map((mk) => {
      const yr = mk.slice(0, 4);
      const moIdx = Math.max(0, Math.min(11, Number(mk.slice(5, 7)) - 1));
      const items = dataMap.get(mk) || [];
      let internalSma = 0;
      let eksternalSmp = 0;
      let eksternalSma = 0;
      let diterima = 0;
      let ragu = 0;
      let proses = 0;
      let mengundurkanDiri = 0;

      let externalTotal = 0;
      let externalDiterima = 0;
      let externalRagu = 0;
      let externalProses = 0;
      let externalMundur = 0;

      for (const a of items) {
        const isInternal = a.track === 'internal_sma';
        if (isInternal) {
          internalSma += 1;
        } else if (a.track === 'eksternal_smp') {
          eksternalSmp += 1;
          externalTotal += 1;
        } else {
          eksternalSma += 1;
          externalTotal += 1;
        }

        if (a.status === 'diterima') {
          diterima += 1;
          if (!isInternal) externalDiterima += 1;
        } else if (a.status === 'ragu') {
          ragu += 1;
          if (!isInternal) externalRagu += 1;
        } else if (a.status === 'mengundurkan_diri') {
          mengundurkanDiri += 1;
          if (!isInternal) externalMundur += 1;
        } else {
          proses += 1;
          if (!isInternal) externalProses += 1;
        }
      }
      const total = items.length;
      return {
        monthKey: mk,
        shortLabel: `${MONTH_SHORT_ID[moIdx]} '${yr.slice(2)}`,
        longLabel: `${MONTH_LONG_ID[moIdx]} ${yr}`,
        internalSma,
        eksternalSmp,
        eksternalSma,
        total,
        diterima,
        ragu,
        proses,
        mengundurkanDiri,
        netActive: total - mengundurkanDiri,
        externalTotal,
        externalDiterima,
        externalRagu,
        externalProses,
        externalMundur,
        externalNetActive: externalTotal - externalMundur,
        items,
      };
    });
  }, [applicants, effectiveMode]);

  const nonZeroBuckets = useMemo(
    () => buckets.filter((b) => b.total > 0),
    [buckets]
  );
  const hiddenZeroMonthsCount = buckets.length - nonZeroBuckets.length;
  const visibleBuckets = showAllMonths ? buckets : nonZeroBuckets;

  const periodSummary = useMemo(() => {
    let total = 0;
    let internal = 0;
    let eksSmp = 0;
    let eksSma = 0;
    let diterima = 0;
    let ragu = 0;
    let proses = 0;
    let mundur = 0;

    let externalTotal = 0;
    let externalDiterima = 0;
    let externalRagu = 0;
    let externalProses = 0;
    let externalMundur = 0;

    const periodItems: Applicant[] = [];
    for (const b of buckets) {
      total += b.total;
      internal += b.internalSma;
      eksSmp += b.eksternalSmp;
      eksSma += b.eksternalSma;
      diterima += b.diterima;
      ragu += b.ragu;
      proses += b.proses;
      mundur += b.mengundurkanDiri;

      externalTotal += b.externalTotal;
      externalDiterima += b.externalDiterima;
      externalRagu += b.externalRagu;
      externalProses += b.externalProses;
      externalMundur += b.externalMundur;
      periodItems.push(...b.items);
    }
    const isProses = (a: Applicant) =>
      a.status !== 'diterima' &&
      a.status !== 'ragu' &&
      a.status !== 'mengundurkan_diri';
    return {
      total,
      internal,
      eksSmp,
      eksSma,
      diterima,
      ragu,
      proses,
      mundur,
      netActive: total - mundur,
      prosesItems: periodItems.filter(isProses),
      raguItems: periodItems.filter((a) => a.status === 'ragu'),
      external: {
        total: externalTotal,
        eksSmp,
        eksSma,
        diterima: externalDiterima,
        ragu: externalRagu,
        proses: externalProses,
        mundur: externalMundur,
        netActive: externalTotal - externalMundur,
        prosesItems: periodItems.filter((a) => a.track !== 'internal_sma' && isProses(a)),
        raguItems: periodItems.filter((a) => a.track !== 'internal_sma' && a.status === 'ragu'),
      },
    };
  }, [buckets]);

  const inspectList = (
    title: string,
    subtitle: string,
    items: Applicant[],
    navigateTo: 'internal' | 'external' = 'external'
  ) => {
    if (!onInspectApplicants || items.length === 0) return;
    onInspectApplicants({ title, subtitle, navigateTo, items });
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-3 lg:px-4 lg:py-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-teal-700" />
            <h2 className="text-sm font-bold tracking-wide text-slate-800 uppercase">
              Rekap Pendaftaran Per Bulan ·{' '}
              {activeYear === 'ALL' ? 'Semua TA' : `TA ${activeYear}`}
            </h2>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5 leading-tight">
            Periode pendaftaran PSB dibuka September s.d. Juni (Internal SMA, Eksternal SMP, dan Eksternal SMA)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hiddenZeroMonthsCount > 0 && (
            <button
              type="button"
              onClick={() => setShowAllMonths((prev) => !prev)}
              aria-expanded={showAllMonths}
              className="px-2.5 py-1 text-xs font-semibold border border-slate-300 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              {showAllMonths
                ? `Sembunyikan Bulan Kosong (${hiddenZeroMonthsCount})`
                : `Tampilkan Semua Bulan (${buckets.length})`}
            </button>
          )}
          <div className="inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <select
              aria-label="Filter Periode Rekap Bulanan"
              value={effectiveMode}
              onChange={(e) => setPeriodMode(e.target.value)}
              className="px-2.5 py-1 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:border-teal-700 cursor-pointer"
            >
              {periodOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Summary Cards: 2 Columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          <div className="text-[11px] font-semibold uppercase text-slate-500">
            Total Periode Ini
          </div>
          <div className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-0.5 leading-tight">
            {periodSummary.external.total}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums flex flex-wrap items-center gap-1">
            <span>Aktif: {periodSummary.external.netActive}</span>
            {periodSummary.external.ragu > 0 && (
              <>
                <span>·</span>
                <button
                  type="button"
                  onClick={() =>
                    inspectList(
                      'Pendaftar Eksternal · Status Ragu',
                      `${periodSummary.external.ragu} pendaftar pada periode ini`,
                      periodSummary.external.raguItems,
                      'external'
                    )
                  }
                  className={
                    onInspectApplicants
                      ? 'underline decoration-dotted hover:text-slate-900 font-semibold cursor-pointer'
                      : ''
                  }
                >
                  {periodSummary.external.ragu} ragu
                </button>
              </>
            )}
            {periodSummary.external.proses > 0 && (
              <>
                <span>·</span>
                <button
                  type="button"
                  onClick={() =>
                    inspectList(
                      'Pendaftar Eksternal · Masih Proses',
                      `${periodSummary.external.proses} pendaftar berstatus Mendaftar / Tes Seleksi pada periode ini`,
                      periodSummary.external.prosesItems,
                      'external'
                    )
                  }
                  className={
                    onInspectApplicants
                      ? 'underline decoration-dotted hover:text-slate-900 font-semibold cursor-pointer'
                      : ''
                  }
                >
                  {periodSummary.external.proses} proses
                </button>
              </>
            )}
            {periodSummary.external.mundur > 0 && (
              <span>· {periodSummary.external.mundur} mundur</span>
            )}
          </div>
        </div>

        <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
          <div className="text-[11px] font-semibold uppercase text-emerald-800">
            Berstatus Diterima
          </div>
          <div className="text-lg font-bold text-emerald-900 font-mono tabular-nums mt-0.5 leading-tight">
            {periodSummary.diterima}
          </div>
          <div className="text-[11px] text-emerald-700 mt-0.5 tabular-nums flex flex-wrap items-center gap-1">
            {periodSummary.netActive === periodSummary.diterima ? (
              <span>Semua pendaftar aktif sudah diterima</span>
            ) : (
              <>
                <span>Dari {periodSummary.netActive} aktif (</span>
                {periodSummary.ragu > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      inspectList(
                        'Pendaftar · Status Ragu',
                        `${periodSummary.ragu} pendaftar pada periode ini`,
                        periodSummary.raguItems,
                        periodSummary.raguItems.every((i) => i.track === 'internal_sma')
                          ? 'internal'
                          : 'external'
                      )
                    }
                    className={
                      onInspectApplicants
                        ? 'underline decoration-dotted hover:text-emerald-950 font-semibold cursor-pointer'
                        : ''
                    }
                  >
                    {periodSummary.ragu} ragu
                  </button>
                )}
                {periodSummary.ragu > 0 && periodSummary.proses > 0 && <span>,</span>}
                {periodSummary.proses > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      inspectList(
                        'Pendaftar · Masih Proses (Belum Diterima)',
                        `${periodSummary.proses} pendaftar berstatus Mendaftar / Tes Seleksi pada periode ini`,
                        periodSummary.prosesItems,
                        periodSummary.prosesItems.every((i) => i.track === 'internal_sma')
                          ? 'internal'
                          : 'external'
                      )
                    }
                    className={
                      onInspectApplicants
                        ? 'underline decoration-dotted hover:text-emerald-950 font-semibold cursor-pointer'
                        : ''
                    }
                  >
                    {periodSummary.proses} proses
                  </button>
                )}
                <span>)</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Monthly Table Breakdown */}
      {buckets.length === 0 ? (
        <div className="p-8 bg-slate-50 border border-slate-200 rounded-lg text-center text-xs text-slate-500">
          Belum ada data pendaftaran yang tercatat untuk ditampilkan pada rekap bulanan.
        </div>
      ) : visibleBuckets.length === 0 ? (
        <div className="p-6 bg-slate-50 border border-slate-200 rounded-lg text-center space-y-2.5">
          <p className="text-xs text-slate-600">
            Belum ada pendaftar yang masuk pada bulan-bulan di periode ini.
          </p>
          <button
            type="button"
            onClick={() => setShowAllMonths(true)}
            className="inline-flex items-center px-3 py-1.5 text-xs font-semibold text-teal-700 bg-white border border-teal-200 rounded-lg hover:bg-teal-50 transition-colors cursor-pointer"
          >
            Tampilkan Semua Bulan
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full border-separate border-spacing-0 text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-700">
                  <th className="sticky left-0 z-20 bg-slate-50 border-b border-r border-slate-200 py-2.5 px-3 text-left min-w-[140px] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                    Bulan
                  </th>
                  <th className="border-b border-r border-slate-200 py-2.5 px-3 text-center bg-emerald-50/70 text-emerald-900">
                    Internal SMA
                  </th>
                  <th className="border-b border-r border-slate-200 py-2.5 px-3 text-center bg-sky-50/70 text-sky-900">
                    Eks SMP IT
                  </th>
                  <th className="border-b border-r border-slate-200 py-2.5 px-3 text-center bg-teal-50/70 text-teal-900">
                    Eks SMA IT
                  </th>
                  <th className="border-b border-r border-slate-200 py-2.5 px-3 text-center">
                    Total Masuk
                  </th>
                  <th className="border-b border-r border-slate-200 py-2.5 px-3 text-center">
                    Diterima
                  </th>
                  <th className="border-b border-r border-slate-200 py-2.5 px-3 text-center">
                    Mundur
                  </th>
                  <th className="border-b border-slate-200 py-2.5 px-3 text-center">
                    Netto Aktif
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleBuckets.map((b) => (
                  <tr
                    key={b.monthKey}
                    className={
                      b.total > 0
                        ? 'hover:bg-slate-50/70'
                        : 'bg-slate-50/30 text-slate-400'
                    }
                  >
                    <td className="sticky left-0 z-10 bg-white border-b border-r border-slate-200 py-2 px-3 font-semibold text-slate-800 whitespace-nowrap shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                      {b.total > 0 && onInspectApplicants ? (
                        <button
                          type="button"
                          onClick={() =>
                            inspectList(
                              `Pendaftar Bulan ${b.longLabel}`,
                              `${b.total} pendaftar tercatat pada ${b.longLabel}`,
                              b.items,
                              b.items.every((i) => i.track === 'internal_sma')
                                ? 'internal'
                                : 'external'
                            )
                          }
                          className="text-left text-teal-800 hover:text-teal-950 hover:underline cursor-pointer"
                        >
                          {b.longLabel}
                        </button>
                      ) : (
                        b.longLabel
                      )}
                    </td>
                    <td className="border-b border-r border-slate-200 py-2 px-3 text-center font-mono tabular-nums font-semibold">
                      {b.internalSma > 0 && onInspectApplicants ? (
                        <button
                          type="button"
                          onClick={() =>
                            inspectList(
                              `Internal SMA · ${b.longLabel}`,
                              `${b.internalSma} pendaftar pada ${b.longLabel}`,
                              b.items.filter((i) => i.track === 'internal_sma'),
                              'internal'
                            )
                          }
                          className="hover:underline text-emerald-800 cursor-pointer"
                        >
                          {b.internalSma}
                        </button>
                      ) : (
                        b.internalSma
                      )}
                    </td>
                    <td className="border-b border-r border-slate-200 py-2 px-3 text-center font-mono tabular-nums font-semibold">
                      {b.eksternalSmp > 0 && onInspectApplicants ? (
                        <button
                          type="button"
                          onClick={() =>
                            inspectList(
                              `Eksternal SMP IT · ${b.longLabel}`,
                              `${b.eksternalSmp} pendaftar pada ${b.longLabel}`,
                              b.items.filter((i) => i.track === 'eksternal_smp'),
                              'external'
                            )
                          }
                          className="hover:underline text-sky-800 cursor-pointer"
                        >
                          {b.eksternalSmp}
                        </button>
                      ) : (
                        b.eksternalSmp
                      )}
                    </td>
                    <td className="border-b border-r border-slate-200 py-2 px-3 text-center font-mono tabular-nums font-semibold">
                      {b.eksternalSma > 0 && onInspectApplicants ? (
                        <button
                          type="button"
                          onClick={() =>
                            inspectList(
                              `Eksternal SMA IT · ${b.longLabel}`,
                              `${b.eksternalSma} pendaftar pada ${b.longLabel}`,
                              b.items.filter((i) => i.track === 'eksternal_sma'),
                              'external'
                            )
                          }
                          className="hover:underline text-teal-800 cursor-pointer"
                        >
                          {b.eksternalSma}
                        </button>
                      ) : (
                        b.eksternalSma
                      )}
                    </td>
                    <td className="border-b border-r border-slate-200 py-2 px-3 text-center font-mono tabular-nums font-bold text-slate-900">
                      {b.total > 0 && onInspectApplicants ? (
                        <button
                          type="button"
                          onClick={() =>
                            inspectList(
                              `Total Masuk · ${b.longLabel}`,
                              `${b.total} pendaftar tercatat pada ${b.longLabel}`,
                              b.items,
                              b.items.every((i) => i.track === 'internal_sma')
                                ? 'internal'
                                : 'external'
                            )
                          }
                          className="hover:underline cursor-pointer"
                        >
                          {b.total}
                        </button>
                      ) : (
                        b.total
                      )}
                    </td>
                    <td className="border-b border-r border-slate-200 py-2 px-3 text-center font-mono tabular-nums font-semibold text-teal-700">
                      {b.diterima > 0 && onInspectApplicants ? (
                        <button
                          type="button"
                          onClick={() =>
                            inspectList(
                              `Diterima · ${b.longLabel}`,
                              `${b.diterima} pendaftar diterima pada ${b.longLabel}`,
                              b.items.filter((i) => i.status === 'diterima'),
                              b.items.filter((i) => i.status === 'diterima').every((i) => i.track === 'internal_sma')
                                ? 'internal'
                                : 'external'
                            )
                          }
                          className="hover:underline cursor-pointer"
                        >
                          {b.diterima}
                        </button>
                      ) : (
                        b.diterima
                      )}
                    </td>
                    <td className="border-b border-r border-slate-200 py-2 px-3 text-center font-mono tabular-nums text-red-600">
                      {b.mengundurkanDiri > 0 && onInspectApplicants ? (
                        <button
                          type="button"
                          onClick={() =>
                            inspectList(
                              `Mundur · ${b.longLabel}`,
                              `${b.mengundurkanDiri} pendaftar mundur pada ${b.longLabel}`,
                              b.items.filter((i) => i.status === 'mengundurkan_diri'),
                              'external'
                            )
                          }
                          className="hover:underline cursor-pointer"
                        >
                          {b.mengundurkanDiri}
                        </button>
                      ) : (
                        b.mengundurkanDiri
                      )}
                    </td>
                    <td className="border-b border-slate-200 py-2 px-3 text-center font-mono tabular-nums font-bold text-emerald-700">
                      {b.netActive}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-900 text-white text-xs font-bold">
                  <td className="sticky left-0 z-10 bg-slate-900 border-r border-slate-700 py-2.5 px-3 uppercase tracking-wide shadow-[2px_0_6px_-2px_rgba(0,0,0,0.35)]">
                    Total Periode
                  </td>
                  <td className="border-r border-slate-700 py-2.5 px-3 text-center font-mono tabular-nums">
                    {periodSummary.internal}
                  </td>
                  <td className="border-r border-slate-700 py-2.5 px-3 text-center font-mono tabular-nums">
                    {periodSummary.eksSmp}
                  </td>
                  <td className="border-r border-slate-700 py-2.5 px-3 text-center font-mono tabular-nums">
                    {periodSummary.eksSma}
                  </td>
                  <td className="border-r border-slate-700 py-2.5 px-3 text-center font-mono tabular-nums text-emerald-300">
                    {periodSummary.total}
                  </td>
                  <td className="border-r border-slate-700 py-2.5 px-3 text-center font-mono tabular-nums text-teal-300">
                    {periodSummary.diterima}
                  </td>
                  <td className="border-r border-slate-700 py-2.5 px-3 text-center font-mono tabular-nums text-amber-300">
                    {periodSummary.mundur}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono tabular-nums text-emerald-300">
                    {periodSummary.netActive}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
