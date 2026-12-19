import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  Applicant,
  formatRupiah,
  Gender,
  getSiblingKkCheckSummary,
  getTransferBadgeLabel,
  INITIAL_PAYMENT_STATUS_OPTIONS,
  normalizeYoungerSiblings,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_OPTIONS,
  PaymentStatus,
  RAGU_EXTERNAL_DESC,
  RAGU_INTERNAL_DESC,
  RegistrationStatus,
  STATUS_LABELS,
} from '../types/psb';
import {
  PAYMENT_STATUS_BADGE_STYLES,
  PaymentStatusBadge,
  StatusLabel,
} from './StatusLabel';

interface ApplicantsTableViewProps {
  mode: 'internal' | 'external';
  applicants: Applicant[];
  hasTuAccess?: boolean;
  onAddNew: (defaultTrack: 'internal_sma' | 'eksternal_smp' | 'eksternal_sma') => void;
  onEdit: (applicant: Applicant) => void;
  onChangeStatus: (applicant: Applicant) => void;
  onChangePaymentStatus?: (
    applicant: Applicant,
    paymentStatus: PaymentStatus
  ) => Promise<void> | void;
  onDelete: (applicant: Applicant) => void;
  readOnly?: boolean;
}

export function ApplicantsTableView({
  mode,
  applicants,
  hasTuAccess = true,
  onAddNew,
  onEdit,
  onChangeStatus,
  onChangePaymentStatus,
  onDelete,
  readOnly = false,
}: ApplicantsTableViewProps) {
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState<'ALL' | Gender>('ALL');
  const [levelFilter, setLevelFilter] = useState<'ALL' | 'SMP IT' | 'SMA IT'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | RegistrationStatus>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<'ALL' | PaymentStatus>('ALL');
  const [updatingPaymentId, setUpdatingPaymentId] = useState<string | null>(null);
  const [tableScrollWidth, setTableScrollWidth] = useState(0);
  const topScrollRef = useRef<HTMLDivElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const tableElementRef = useRef<HTMLTableElement>(null);
  const syncingScrollRef = useRef<'top' | 'table' | null>(null);

  const scopedApplicants = useMemo(() => {
    return applicants.filter((item) => {
      if (mode === 'internal' && item.track !== 'internal_sma') return false;
      if (mode === 'external' && item.track === 'internal_sma') return false;
      if (genderFilter !== 'ALL' && item.gender !== genderFilter) return false;
      if (mode === 'external' && levelFilter !== 'ALL' && item.targetLevel !== levelFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (!readOnly && paymentFilter !== 'ALL' && item.paymentStatus !== paymentFilter) {
        return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const siblingTokens = normalizeYoungerSiblings(item.youngerSiblings)
          .map((s) => `${s.name} ${s.birthYear} ${s.notes}`)
          .join(' ');
        const transferLabel = getTransferBadgeLabel(item);
        const hay = [
          item.fullName,
          item.registrationCode,
          item.originClass,
          transferLabel || '',
          item.enrollmentType === 'pindahan' ? 'pindahan mutasi' : '',
          item.targetGrade || '',
          item.domicileCity,
          item.domicileProvince,
          item.originSchoolName,
          item.promoName,
          ...(readOnly ? [] : [item.promoBenefit, PAYMENT_STATUS_LABELS[item.paymentStatus]]),
          item.infoSource,
          item.infoSourceDetail || '',
          item.parentName,
          item.parentPhone,
          item.statusReason,
          siblingTokens,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [applicants, mode, genderFilter, levelFilter, statusFilter, paymentFilter, search, readOnly]);

  const baseList = useMemo(
    () =>
      applicants.filter((item) =>
        mode === 'internal'
          ? item.track === 'internal_sma'
          : item.track !== 'internal_sma'
      ),
    [applicants, mode]
  );

  const putraCount = baseList.filter((a) => a.gender === 'Putra').length;
  const putriCount = baseList.filter((a) => a.gender === 'Putri').length;
  const smpCount = baseList.filter((a) => a.targetLevel === 'SMP IT').length;
  const smaCount = baseList.filter((a) => a.targetLevel === 'SMA IT').length;

  useEffect(() => {
    const el = tableElementRef.current;
    if (!el) return;
    const syncWidth = () => {
      setTableScrollWidth(el.scrollWidth);
    };
    syncWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    return undefined;
  }, [scopedApplicants.length, mode]);

  const handleTopScroll = () => {
    if (syncingScrollRef.current === 'table') {
      syncingScrollRef.current = null;
      return;
    }
    if (topScrollRef.current && tableScrollRef.current) {
      syncingScrollRef.current = 'top';
      tableScrollRef.current.scrollLeft = topScrollRef.current.scrollLeft;
    }
  };

  const handleTableScroll = () => {
    if (syncingScrollRef.current === 'top') {
      syncingScrollRef.current = null;
      return;
    }
    if (topScrollRef.current && tableScrollRef.current) {
      syncingScrollRef.current = 'table';
      topScrollRef.current.scrollLeft = tableScrollRef.current.scrollLeft;
    }
  };

  const nudgeHorizontalScroll = (delta: number) => {
    if (!tableScrollRef.current) return;
    tableScrollRef.current.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <div className="space-y-5">
      {/* Header & Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900">
            {mode === 'internal'
              ? 'Pendaftar Internal SMP IT (Kelas 9 Putra & Putri) → SMA IT'
              : 'Pendaftar Eksternal SMP IT & SMA IT'}
          </h2>
          <p className="text-xs text-slate-500 tabular-nums">
            {mode === 'internal'
              ? `Total ${baseList.length} santri internal · Kelas 9 Putra: ${putraCount} · Kelas 9 Putri: ${putriCount}`
              : `Total ${baseList.length} pendaftar eksternal · SMP IT: ${smpCount} · SMA IT: ${smaCount} · Putra: ${putraCount} · Putri: ${putriCount}`}
          </p>
        </div>
        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {mode === 'internal' ? (
              <button
                type="button"
                onClick={() => onAddNew('internal_sma')}
                className="inline-flex items-center gap-2 px-4 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Pendaftar Internal</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onAddNew('eksternal_smp')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Daftar Eksternal SMP</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAddNew('eksternal_sma')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Daftar Eksternal SMA</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama santri, kode daftar, kota domisili, asal sekolah, promo, atau wali..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Gender segmented control */}
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              {(['ALL', 'Putra', 'Putri'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGenderFilter(g)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    genderFilter === g
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {g === 'ALL' ? 'Semua Gender' : g}
                </button>
              ))}
            </div>

            {mode === 'external' && (
              <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
                {(['ALL', 'SMP IT', 'SMA IT'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevelFilter(lvl)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      levelFilter === lvl
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lvl === 'ALL' ? 'Semua Jenjang' : lvl}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Status & Payment Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua Status
            </button>
            {(
              [
                'mendaftar',
                'ragu',
                'tes_seleksi',
                'diterima',
                'mengundurkan_diri',
              ] as RegistrationStatus[]
            )
              .filter((st) => !(mode === 'internal' && st === 'tes_seleksi'))
              .map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {STATUS_LABELS[st]}
              </button>
            ))}
          </div>

          {!readOnly && (
            <select
              aria-label="Filter Status Pembayaran Biaya Awal Tahun"
              value={paymentFilter}
              onChange={(e) =>
                setPaymentFilter(e.target.value as 'ALL' | PaymentStatus)
              }
              className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-teal-700 cursor-pointer"
            >
              <option value="ALL">Semua Pembayaran Biaya Awal Tahun</option>
              {PAYMENT_STATUS_OPTIONS.map((pst) => (
                <option key={pst} value={pst}>
                  {PAYMENT_STATUS_LABELS[pst]}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="text-[11px] text-amber-900 bg-amber-50/70 border border-amber-200/80 rounded-lg px-3 py-1.5 leading-snug">
          <span className="font-bold">
            Keterangan Status{' '}
            {mode === 'internal' ? 'Internal Ragu' : 'Eksternal Ragu'}:
          </span>{' '}
          {mode === 'internal' ? RAGU_INTERNAL_DESC : RAGU_EXTERNAL_DESC}{' '}
          <span className="text-slate-600">
            (Status Ragu tidak dihitung ke angka Diterima / Masuk kuota.)
          </span>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {scopedApplicants.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <div className="text-sm font-semibold text-slate-800">
              Tidak ada data pendaftar yang cocok dengan filter
            </div>
            <p className="text-xs text-slate-500">
              Ubah kata kunci pencarian atau tambahkan pendaftar baru pada jalur ini.
            </p>
          </div>
        ) : (
          <div>
            {/* Top Table Scroll Bar & Quick Navigation */}
            <div className="px-4 py-2 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-600 tabular-nums">
                Menampilkan {scopedApplicants.length} dari {baseList.length} pendaftar · Geser samping langsung dari sini
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => nudgeHorizontalScroll(-280)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Geser Kiri</span>
                </button>
                <button
                  type="button"
                  onClick={() => nudgeHorizontalScroll(280)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Geser Kanan</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div
              ref={topScrollRef}
              onScroll={handleTopScroll}
              className="overflow-x-auto overflow-y-hidden border-b border-slate-200 bg-slate-50/50"
              aria-label="Penggeser samping tabel pendaftar"
            >
              <div
                style={{ width: Math.max(tableScrollWidth, 960), height: 1 }}
              />
            </div>

            <div
              ref={tableScrollRef}
              onScroll={handleTableScroll}
              className="overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            >
              <table ref={tableElementRef} className="w-full text-left border-separate border-spacing-0">
                <thead className="bg-slate-50">
                  <tr className="text-xs font-semibold text-slate-600">
                    <th className="sticky left-0 z-20 bg-slate-50 py-3 px-4 whitespace-nowrap min-w-[190px] max-w-[220px] border-b border-slate-200 border-r border-r-slate-200">
                      Santri &amp; Kode
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap border-b border-slate-200 bg-slate-50">
                      {mode === 'internal' ? 'Asal Kelas 9 & Tujuan' : 'Jenjang & Asal Sekolah'}
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap border-b border-slate-200 bg-slate-50">Domisili</th>
                    <th className="py-3 px-4 whitespace-nowrap border-b border-slate-200 bg-slate-50">Promo &amp; Info Pesantren</th>
                    <th className="py-3 px-4 whitespace-nowrap border-b border-slate-200 bg-slate-50">Wali Santri</th>
                    {!readOnly && (
                      <>
                        <th className="py-3 px-4 whitespace-nowrap border-b border-slate-200 bg-slate-50">Biaya Pendaftaran</th>
                        <th className="py-3 px-4 whitespace-nowrap border-b border-slate-200 bg-slate-50">Pembayaran Biaya Awal Tahun</th>
                      </>
                    )}
                    <th className="py-3 px-4 whitespace-nowrap border-b border-slate-200 bg-slate-50">Status &amp; Alasan</th>
                    {!readOnly && (
                      <th className="py-3 px-4 text-right whitespace-nowrap border-b border-slate-200 bg-slate-50">Aksi</th>
                    )}
                  </tr>
                </thead>
                <tbody className="text-sm [&_td]:border-b [&_td]:border-slate-100">
                {scopedApplicants.map((item) => {
                  const kkSummary = getSiblingKkCheckSummary(item);
                  const transferBadge = getTransferBadgeLabel(item);
                  return (
                  <tr key={item.id} className="group hover:bg-slate-50">
                    <td className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 py-3.5 px-4 align-top min-w-[190px] max-w-[220px] border-r border-r-slate-200">
                      <div className="font-semibold text-slate-900">
                        {item.fullName}
                      </div>
                      {transferBadge && (
                        <div className="mt-1">
                          <span className="inline-flex items-center px-2 py-0.5 text-[10.5px] font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-md">
                            {transferBadge}
                          </span>
                        </div>
                      )}
                      <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                        {item.registrationCode} · {item.gender}
                      </div>
                      {kkSummary.needsCheck &&
                        (readOnly ? (
                          <span className="mt-1.5 inline-flex items-center px-2 py-0.5 text-[10.5px] font-semibold bg-amber-50 text-amber-800 border border-amber-300 rounded-md">
                            ⚠️ Adik KK Belum Dicek
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onEdit(item)}
                            title="Berkas KK sudah dicentang, klik untuk lengkapi data adik kandung"
                            className="mt-1.5 inline-flex items-center px-2 py-0.5 text-[10.5px] font-semibold bg-amber-50 text-amber-800 border border-amber-300 rounded-md hover:bg-amber-100 transition-colors cursor-pointer"
                          >
                            ⚠️ Adik KK Belum Dicek
                          </button>
                        ))}
                      {kkSummary.isDone &&
                        (readOnly ? (
                          <span
                            title={
                              kkSummary.siblingCount > 0
                                ? `${kkSummary.siblingCount} adik kandung terdata dari KK`
                                : 'Ditandai tidak memiliki adik / anak bungsu'
                            }
                            className="mt-1.5 inline-flex items-center px-2 py-0.5 text-[10.5px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-md"
                          >
                            ✅ Data Adik KK Selesai
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onEdit(item)}
                            title={
                              kkSummary.siblingCount > 0
                                ? `${kkSummary.siblingCount} adik kandung terdata dari KK`
                                : 'Ditandai tidak memiliki adik / anak bungsu'
                            }
                            className="mt-1.5 inline-flex items-center px-2 py-0.5 text-[10.5px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-md hover:bg-emerald-100 transition-colors cursor-pointer"
                          >
                            ✅ Data Adik KK Selesai
                          </button>
                        ))}
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <div className="text-xs font-semibold text-slate-800">
                        {item.targetLevel}
                        {mode === 'internal' && item.originClass !== '-'
                          ? ` · Kelas ${item.originClass}`
                          : transferBadge
                            ? ` · ${item.targetGrade}`
                            : ''}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {item.originSchoolLevel} — {item.originSchoolName}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <div className="text-xs font-semibold text-slate-800">
                        {item.domicileCity}, {item.domicileProvince}
                      </div>
                      {item.domicileAddress && (
                        <div className="text-xs text-slate-500 mt-0.5 max-w-[200px] truncate">
                          {item.domicileAddress}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <div className="text-xs font-semibold text-teal-800">
                        {item.promoName}
                      </div>
                      {!readOnly && item.promoBenefit && (
                        <div
                          className="text-[11px] text-slate-600 mt-0.5 whitespace-nowrap truncate max-w-[260px]"
                          title={item.promoBenefit}
                        >
                          {item.promoBenefit}
                        </div>
                      )}
                      <div className="text-xs text-slate-500 mt-0.5">
                        Info: {item.infoSource}
                        {item.infoSourceDetail ? (
                          <span className="text-slate-700"> — {item.infoSourceDetail}</span>
                        ) : !readOnly ? (
                          <button
                            type="button"
                            onClick={() => onEdit(item)}
                            className="ml-1.5 text-[11px] font-medium text-teal-700 hover:underline cursor-pointer"
                            title="Tambahkan sub detail sumber informasi secara manual"
                          >
                            + Sub detail
                          </button>
                        ) : null}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <div className="text-xs font-medium text-slate-800">
                        {item.parentName}
                      </div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                        {item.parentPhone}
                      </div>
                    </td>

                    {!readOnly && (
                      <>
                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <div className="text-xs font-semibold text-slate-900 font-mono tabular-nums">
                            {item.track === 'internal_sma'
                              ? 'Rp 0'
                              : formatRupiah(item.registrationFeeAmount)}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {item.track === 'internal_sma'
                              ? 'Gratis Internal'
                              : item.registrationFeeAmount === 0
                                ? 'Gratis · Lunas'
                                : 'Lunas Pendaftaran'}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          {onChangePaymentStatus &&
                          (hasTuAccess ||
                            item.paymentStatus === 'belum_bayar' ||
                            item.paymentStatus === 'lunas_pendaftaran') ? (
                            <select
                              aria-label={`Status pembayaran biaya awal tahun ${item.fullName}`}
                              value={item.paymentStatus}
                              disabled={updatingPaymentId === item.id}
                              onChange={async (e) => {
                                const nextStatus = e.target.value as PaymentStatus;
                                if (nextStatus === item.paymentStatus) return;
                                setUpdatingPaymentId(item.id);
                                try {
                                  await onChangePaymentStatus(item, nextStatus);
                                } finally {
                                  setUpdatingPaymentId(null);
                                }
                              }}
                              className={`px-2 py-1 text-[11px] font-semibold border rounded-md cursor-pointer focus:outline-none disabled:opacity-60 ${PAYMENT_STATUS_BADGE_STYLES[item.paymentStatus]}`}
                            >
                              {(hasTuAccess
                                ? PAYMENT_STATUS_OPTIONS
                                : INITIAL_PAYMENT_STATUS_OPTIONS
                              ).map((pst) => (
                                <option
                                  key={pst}
                                  value={pst}
                                  className="bg-white text-slate-800"
                                >
                                  {PAYMENT_STATUS_LABELS[pst]}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <PaymentStatusBadge status={item.paymentStatus} />
                          )}
                        </td>
                      </>
                    )}

                    <td className="py-3.5 px-4 align-top max-w-[230px]">
                      <StatusLabel status={item.status} track={item.track} />
                      {(item.status === 'ragu' || item.status === 'mengundurkan_diri') &&
                        item.statusReason && (
                          <div className="text-xs text-slate-600 mt-1 leading-snug">
                            {item.statusCategoryReason ? `${item.statusCategoryReason}: ` : ''}
                            {item.statusReason}
                          </div>
                        )}
                      {item.status === 'tes_seleksi' && item.selectionSchedule && (
                        <div className="text-xs text-blue-700 mt-1">
                          {item.selectionSchedule}
                        </div>
                      )}
                    </td>

                    {!readOnly && (
                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onChangeStatus(item)}
                            title="Ubah Status & Alasan"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Status</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onEdit(item)}
                            title="Edit Data Pendaftar"
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(item)}
                            title="Hapus Data"
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                  );
                })}
              </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
