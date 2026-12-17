import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarRange,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  UserPlus,
} from 'lucide-react';
import {
  estimateSiblingPsbYearsFromGrade,
  normalizeSiblingGradeValue,
  SIBLING_GRADE_OPTIONS,
} from '../types/psb';
import {
  buildSiblingWhatsAppUrl,
  SIBLING_PROSPECT_STATUS_LABELS,
  SIBLING_PROSPECT_STATUS_OPTIONS,
  SiblingProspectItem,
  SiblingProspectStatus,
  SiblingYearSummary,
} from '../utils/siblingProspects';

interface SiblingFollowUpSectionProps {
  variant: 'full' | 'compact';
  activeYear: string;
  prospects: SiblingProspectItem[];
  yearSummaries?: SiblingYearSummary[];
  allYearsTotal?: number;
  unscheduledCount?: number;
  onSelectAcademicYear?: (year: string) => void;
  onChangeStatus: (
    item: SiblingProspectItem,
    status: SiblingProspectStatus
  ) => Promise<void>;
  onChangeActualGrade?: (
    item: SiblingProspectItem,
    grade: string
  ) => Promise<void>;
  onEnrollSibling: (item: SiblingProspectItem) => void;
  onOpenLeads?: () => void;
}

const STATUS_SELECT_STYLES: Record<SiblingProspectStatus, string> = {
  belum_dihubungi:
    'bg-amber-50 border-amber-300 text-amber-900 focus:border-amber-600',
  sudah_dihubungi:
    'bg-sky-50 border-sky-300 text-sky-900 focus:border-sky-600',
  akan_daftar:
    'bg-emerald-50 border-emerald-300 text-emerald-900 focus:border-emerald-600',
  tidak_lanjut:
    'bg-slate-100 border-slate-300 text-slate-600 focus:border-slate-500',
};

const STATUS_BADGE_STYLES: Record<SiblingProspectStatus, string> = {
  belum_dihubungi: 'bg-amber-100 text-amber-900 border-amber-200',
  sudah_dihubungi: 'bg-sky-100 text-sky-900 border-sky-200',
  akan_daftar: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  tidak_lanjut: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function SiblingFollowUpSection({
  variant,
  activeYear,
  prospects,
  yearSummaries = [],
  allYearsTotal = 0,
  unscheduledCount = 0,
  onSelectAcademicYear,
  onChangeStatus,
  onChangeActualGrade,
  onEnrollSibling,
  onOpenLeads,
}: SiblingFollowUpSectionProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | SiblingProspectStatus>(
    'ALL'
  );
  const [levelFilter, setLevelFilter] = useState<'ALL' | 'SMP IT' | 'SMA IT'>(
    'ALL'
  );
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [gradeNotice, setGradeNotice] = useState<{
    message: string;
    jumpYear?: string;
  } | null>(null);
  const [expandedCompact, setExpandedCompact] = useState(false);

  const taLabel = activeYear === 'ALL' ? 'Semua TA' : `TA ${activeYear}`;

  const counts = useMemo(() => {
    const res = {
      total: prospects.length,
      belum_dihubungi: 0,
      sudah_dihubungi: 0,
      akan_daftar: 0,
      tidak_lanjut: 0,
      smp: 0,
      sma: 0,
    };
    for (const p of prospects) {
      res[p.followUpStatus] += 1;
      if (p.targetLevel === 'SMP IT') res.smp += 1;
      else res.sma += 1;
    }
    return res;
  }, [prospects]);

  const filtered = useMemo(() => {
    return prospects.filter((p) => {
      if (statusFilter !== 'ALL' && p.followUpStatus !== statusFilter) {
        return false;
      }
      if (levelFilter !== 'ALL' && p.targetLevel !== levelFilter) {
        return false;
      }
      return true;
    });
  }, [prospects, statusFilter, levelFilter]);

  const handleStatusSelect = async (
    item: SiblingProspectItem,
    nextStatus: SiblingProspectStatus
  ) => {
    setSavingKey(item.prospectKey);
    try {
      await onChangeStatus(item, nextStatus);
    } finally {
      setSavingKey(null);
    }
  };

  const handleGradeSelect = async (
    item: SiblingProspectItem,
    nextGrade: string
  ) => {
    if (!onChangeActualGrade) return;
    setSavingKey(item.prospectKey);
    try {
      await onChangeActualGrade(item, nextGrade);
      const est = nextGrade
        ? estimateSiblingPsbYearsFromGrade(nextGrade)
        : null;
      const targetSummary = est
        ? [
            est.smpTargetTa ? `SMP IT: TA ${est.smpTargetTa}` : null,
            est.smaTargetTa ? `SMA IT: TA ${est.smaTargetTa}` : null,
          ]
            .filter(Boolean)
            .join(' · ')
        : '';
      const jumpYear =
        est?.defaultTargetYear &&
        est.defaultTargetYear !== activeYear &&
        activeYear !== 'ALL'
          ? est.defaultTargetYear
          : undefined;
      setGradeNotice({
        message: nextGrade
          ? `Kelas ananda ${item.siblingName} dikoreksi menjadi ${nextGrade}.${targetSummary ? ` Target otomatis disesuaikan (${targetSummary}).` : ''}`
          : `Koreksi kelas ananda ${item.siblingName} dikembalikan ke Belum Dikonfirmasi (Ikut Tahun Lahir).`,
        jumpYear,
      });
      setTimeout(() => setGradeNotice(null), 8000);
    } finally {
      setSavingKey(null);
    }
  };

  const renderYearRecapBar = () => {
    if (yearSummaries.length === 0 && allYearsTotal === 0) return null;
    return (
      <div className="px-4 sm:px-5 py-2.5 bg-amber-50/50 border-b border-amber-200/80 flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 mr-1">
          <CalendarRange className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span>Rekap Jadwal per TA:</span>
        </span>
        {yearSummaries.map((yr) => {
          const isCurrent = activeYear === yr.year;
          return (
            <button
              key={yr.year}
              type="button"
              onClick={() => onSelectAcademicYear?.(yr.year)}
              disabled={!onSelectAcademicYear}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors ${
                onSelectAcademicYear ? 'cursor-pointer' : 'cursor-default'
              } ${
                isCurrent
                  ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                  : 'bg-white text-slate-700 border-amber-200 hover:border-teal-500 hover:text-teal-900'
              }`}
              title={`Target SMP IT: ${yr.smpCount} · Target SMA IT: ${yr.smaCount} · Belum dihubungi: ${yr.belumDihubungi}`}
            >
              <span className="font-mono">TA {yr.year}</span>
              <span
                className={`px-1.5 py-0.2 rounded font-mono text-[10px] font-bold ${
                  isCurrent
                    ? 'bg-teal-900/50 text-white'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                {yr.total}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onSelectAcademicYear?.('ALL')}
          disabled={!onSelectAcademicYear}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors ${
            onSelectAcademicYear ? 'cursor-pointer' : 'cursor-default'
          } ${
            activeYear === 'ALL'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
          }`}
        >
          <span>Semua TA</span>
          <span
            className={`px-1.5 py-0.2 rounded font-mono text-[10px] font-bold ${
              activeYear === 'ALL'
                ? 'bg-slate-700 text-white'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {allYearsTotal}
          </span>
        </button>
      </div>
    );
  };

  if (variant === 'compact') {
    const previewList = expandedCompact ? prospects : prospects.slice(0, 4);

    return (
      <section className="bg-amber-50/60 border border-amber-200 rounded-xl overflow-hidden">
        {gradeNotice && (
          <div className="mx-4 sm:mx-5 mt-3 p-3 bg-teal-50 border border-teal-200 rounded-lg text-xs font-medium text-teal-900 flex flex-wrap items-center justify-between gap-2">
            <span>{gradeNotice.message}</span>
            <div className="flex items-center gap-2 shrink-0">
              {gradeNotice.jumpYear && onSelectAcademicYear && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectAcademicYear(gradeNotice.jumpYear!);
                    setGradeNotice(null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-semibold rounded-md transition-colors cursor-pointer"
                >
                  <span>Buka TA {gradeNotice.jumpYear}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setGradeNotice(null)}
                className="text-teal-700 hover:text-teal-900 font-bold px-1 cursor-pointer"
              >
                ×
              </button>
            </div>
          </div>
        )}
        <div className="px-4 sm:px-5 py-3.5 border-b border-amber-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 bg-amber-50">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
              🔔 Prospek Adik Santri Siap Follow-Up — {taLabel}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {counts.total > 0 ? (
                <>
                  Ditemukan{' '}
                  <span className="font-bold text-slate-900 font-mono">
                    {counts.total}
                  </span>{' '}
                  adik santri siap masuk pada {taLabel} (belum terdaftar PSB) ·{' '}
                  <span className="font-semibold text-amber-900 font-mono">
                    {counts.belum_dihubungi} Belum Dihubungi
                  </span>
                  {counts.akan_daftar > 0 && (
                    <>
                      {' '}
                      ·{' '}
                      <span className="font-semibold text-emerald-800 font-mono">
                        {counts.akan_daftar} Akan Daftar
                      </span>
                    </>
                  )}{' '}
                  · Target SMP IT:{' '}
                  <span className="font-mono font-semibold">{counts.smp}</span>,
                  SMA IT:{' '}
                  <span className="font-mono font-semibold">{counts.sma}</span>
                </>
              ) : yearSummaries.length > 0 ? (
                <>
                  Belum ada jadwal adik santri masuk pada {taLabel}. Tersedia{' '}
                  <span className="font-bold text-slate-900 font-mono">
                    {allYearsTotal}
                  </span>{' '}
                  prospek adik santri mulai TA 2027/2028 ke atas — klik tombol TA di bawah untuk melihat.
                </>
              ) : (
                <>
                  Memantau otomatis adik kandung dari Santri Aktif &amp; Pendaftar PSB mulai TA 2027/2028 ke atas (Tahun Lahir + 12 SMP IT / + 15 SMA IT atau hasil koreksi kelas).
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {prospects.length > 4 && (
              <button
                type="button"
                onClick={() => setExpandedCompact((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-900 bg-white border border-amber-300 rounded-lg hover:bg-amber-100/70 transition-colors cursor-pointer"
              >
                {expandedCompact ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>Ringkas (4)</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>Lihat Semua ({prospects.length})</span>
                  </>
                )}
              </button>
            )}
            {onOpenLeads && (
              <button
                type="button"
                onClick={onOpenLeads}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Buka Input Lead</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {renderYearRecapBar()}

        {prospects.length === 0 ? (
          <div className="px-4 sm:px-5 py-4 bg-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs text-slate-600 leading-relaxed">
              {yearSummaries.length > 0 ? (
                <span>
                  Pada <span className="font-semibold text-slate-900">{taLabel}</span> belum ada adik santri yang masuk jadwal usia PSB. Pilih salah satu TA di rekap atas (misalnya{' '}
                  <span className="font-mono font-semibold text-teal-800">
                    TA {yearSummaries[0].year}
                  </span>
                  ) untuk langsung melakukan follow-up.
                </span>
              ) : (
                <span>
                  Belum ada data adik kandung dengan tahun lahir / target TA yang tercatat.
                  {unscheduledCount > 0 && (
                    <>
                      {' '}
                      Terdapat <span className="font-bold text-amber-900">{unscheduledCount}</span> data saudara di Santri Aktif yang belum diisi Target Tahun PSB / Tahun Lahir.
                    </>
                  )}
                </span>
              )}
            </div>
            {yearSummaries.length > 0 && onSelectAcademicYear && (
              <button
                type="button"
                onClick={() => onSelectAcademicYear(yearSummaries[0].year)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>
                  Buka TA {yearSummaries[0].year} ({yearSummaries[0].total} prospek)
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-amber-200/70 bg-white">
            {previewList.map((item) => {
              const waUrl = buildSiblingWhatsAppUrl(item);
              const isSaving = savingKey === item.prospectKey;
              return (
                <div
                  key={item.prospectKey}
                  className="px-4 sm:px-5 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-900">
                        {item.siblingName}
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-[11px] font-bold rounded border ${
                          item.targetLevel === 'SMP IT'
                            ? 'bg-sky-50 text-sky-900 border-sky-200'
                            : 'bg-indigo-50 text-indigo-900 border-indigo-200'
                        }`}
                      >
                        Target {item.targetLevel}
                      </span>
                      {activeYear === 'ALL' && (
                        <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-semibold bg-slate-100 text-slate-700 border border-slate-200 rounded">
                          TA {item.targetYear}
                        </span>
                      )}
                      {item.isVerifiedGrade && item.actualGrade && (
                        <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-bold bg-teal-50 text-teal-900 border border-teal-300 rounded">
                          ✅ Terverifikasi: {item.actualGrade}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border ${
                          STATUS_BADGE_STYLES[item.followUpStatus]
                        }`}
                      >
                        {SIBLING_PROSPECT_STATUS_LABELS[item.followUpStatus]}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>
                        Kakak:{' '}
                        <span className="font-semibold text-slate-800">
                          {item.kakakName}
                        </span>{' '}
                        ({item.kakakMetaLabel})
                      </span>
                      <span className="text-slate-300">·</span>
                      <span>
                        Ortu/Wali:{' '}
                        <span className="font-medium text-slate-800">
                          {item.parentName}
                        </span>{' '}
                        ({item.parentPhone || '-'})
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <select
                      aria-label={`Status follow-up ${item.siblingName}`}
                      disabled={isSaving}
                      value={item.followUpStatus}
                      onChange={(e) =>
                        handleStatusSelect(
                          item,
                          e.target.value as SiblingProspectStatus
                        )
                      }
                      className={`px-2.5 py-1.5 text-xs font-semibold border rounded-lg cursor-pointer focus:outline-none ${
                        STATUS_SELECT_STYLES[item.followUpStatus]
                      }`}
                    >
                      {SIBLING_PROSPECT_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {SIBLING_PROSPECT_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label={`Koreksi kelas ${item.siblingName}`}
                      disabled={isSaving}
                      value={normalizeSiblingGradeValue(item.actualGrade)}
                      onChange={(e) => handleGradeSelect(item, e.target.value)}
                      className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-teal-700 cursor-pointer"
                      title="Koreksi kelas asli saat dihubungi (bisa direvisi berulang kali)"
                    >
                      <option value="">
                        Belum Dikonfirmasi (Ikut Tahun Lahir)
                      </option>
                      {SIBLING_GRADE_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>

                    {waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Chat WhatsApp ke ${item.parentName} (${item.parentPhone})`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Chat WA</span>
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-400 bg-slate-100 border border-slate-200 rounded-lg whitespace-nowrap">
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>No HP Kosong</span>
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => onEnrollSibling(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Proses Daftar PSB</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  // FULL VARIANT (Input Lead page)
  return (
    <section className="bg-white border border-amber-300/90 rounded-xl overflow-hidden shadow-xs">
      {gradeNotice && (
        <div className="mx-5 mt-4 p-3 bg-teal-50 border border-teal-200 rounded-lg text-xs font-medium text-teal-900 flex flex-wrap items-center justify-between gap-2">
          <span>{gradeNotice.message}</span>
          <div className="flex items-center gap-2 shrink-0">
            {gradeNotice.jumpYear && onSelectAcademicYear && (
              <button
                type="button"
                onClick={() => {
                  onSelectAcademicYear(gradeNotice.jumpYear!);
                  setGradeNotice(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-semibold rounded-md transition-colors cursor-pointer"
              >
                <span>Buka TA {gradeNotice.jumpYear}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setGradeNotice(null)}
              className="text-teal-700 hover:text-teal-900 font-bold px-1 cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>
      )}
      <div className="px-5 py-4 bg-amber-50/90 border-b border-amber-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900">
            🔔 Prospek Adik Santri Siap Follow-Up — {taLabel}
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Daftar otomatis adik kandung dari data Santri Aktif &amp; Pendaftar PSB mulai TA 2027/2028 ke atas (estimasi Tahun Lahir + 12 SMP IT / + 15 SMA IT atau hasil koreksi kelas asli). Prospek di bawah TA 2027/2028 dan yang sudah terdaftar PSB otomatis dikecualikan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs font-mono tabular-nums">
          <span className="px-2.5 py-1 rounded-md bg-white border border-amber-200 text-slate-800 font-bold">
            {taLabel}: {counts.total}
          </span>
          <span className="px-2.5 py-1 rounded-md bg-sky-50 border border-sky-200 text-sky-900 font-semibold">
            SMP IT: {counts.smp}
          </span>
          <span className="px-2.5 py-1 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-900 font-semibold">
            SMA IT: {counts.sma}
          </span>
        </div>
      </div>

      {renderYearRecapBar()}

      {prospects.length > 0 && (
        <div className="px-5 py-3 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                statusFilter === 'ALL'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Semua ({counts.total})
            </button>
            {SIBLING_PROSPECT_STATUS_OPTIONS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {SIBLING_PROSPECT_STATUS_LABELS[st]} ({counts[st]})
              </button>
            ))}
          </div>

          <div className="inline-flex items-center p-0.5 bg-white border border-slate-200 rounded-lg">
            {(['ALL', 'SMP IT', 'SMA IT'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  levelFilter === lvl
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lvl === 'ALL' ? 'Semua Jenjang' : `Target ${lvl}`}
              </button>
            ))}
          </div>
        </div>
      )}

      {prospects.length === 0 ? (
        <div className="p-8 text-center space-y-2.5">
          <div className="text-sm font-semibold text-slate-800">
            Belum ada prospek adik santri yang masuk jadwal PSB pada {taLabel}
          </div>
          <p className="text-xs text-slate-500 max-w-xl mx-auto leading-relaxed">
            Pastikan tahun lahir adik kandung (di form Pendaftar PSB bagian Data Adik Kandung KK) atau target tahun PSB saudara (di form Santri Aktif) sudah terisi.
            {unscheduledCount > 0 && (
              <>
                {' '}
                (Tercatat{' '}
                <span className="font-semibold text-amber-900">
                  {unscheduledCount}
                </span>{' '}
                data saudara di Santri Aktif belum memiliki Tahun Lahir / Target TA.)
              </>
            )}
          </p>
          {yearSummaries.length > 0 && onSelectAcademicYear && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {yearSummaries.map((yr) => (
                <button
                  key={yr.year}
                  type="button"
                  onClick={() => onSelectAcademicYear(yr.year)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer"
                >
                  <span>
                    Buka TA {yr.year} ({yr.total} prospek)
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => onSelectAcademicYear('ALL')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <span>Tampilkan Semua TA ({allYearsTotal})</span>
              </button>
            </div>
          )}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-8 text-center space-y-1">
          <div className="text-sm font-semibold text-slate-800">
            Tidak ada prospek pada filter status / jenjang ini
          </div>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('ALL');
              setLevelFilter('ALL');
            }}
            className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
          >
            Tampilkan semua prospek ({prospects.length})
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Nama Adik &amp; Target Jenjang</th>
                <th className="py-3 px-4">Nama Kakak &amp; Orang Tua</th>
                <th className="py-3 px-4">Status Follow-Up</th>
                <th className="py-3 px-4 text-right">Aksi Cepat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((item) => {
                const waUrl = buildSiblingWhatsAppUrl(item);
                const isSaving = savingKey === item.prospectKey;
                return (
                  <tr
                    key={item.prospectKey}
                    className={`hover:bg-slate-50/70 ${
                      item.followUpStatus === 'tidak_lanjut' ? 'opacity-75' : ''
                    }`}
                  >
                    <td className="py-3.5 px-4 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-900">
                          {item.siblingName}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 text-[11px] font-bold rounded border ${
                            item.targetLevel === 'SMP IT'
                              ? 'bg-sky-50 text-sky-900 border-sky-200'
                              : 'bg-indigo-50 text-indigo-900 border-indigo-200'
                          }`}
                        >
                          Target {item.targetLevel}
                        </span>
                        {activeYear === 'ALL' && (
                          <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-semibold bg-slate-100 text-slate-700 border border-slate-200 rounded">
                            TA {item.targetYear}
                          </span>
                        )}
                        {item.isVerifiedGrade && item.actualGrade && (
                          <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-bold bg-teal-50 text-teal-900 border border-teal-300 rounded">
                            ✅ Terverifikasi: {item.actualGrade}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-600 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>
                          {item.hasExplicitGender
                            ? item.siblingGender
                            : 'Gender cek saat daftar'}
                        </span>
                        {item.birthYear && (
                          <>
                            <span className="text-slate-300">·</span>
                            <span className="font-mono">
                              Lahir {item.birthYear}
                            </span>
                          </>
                        )}
                        {item.educationLabel && (
                          <>
                            <span className="text-slate-300">·</span>
                            <span>{item.educationLabel}</span>
                          </>
                        )}
                      </div>
                      {item.notes && (
                        <div className="text-[11px] text-slate-500 mt-1 leading-snug max-w-md">
                          Catatan: {item.notes}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <div className="text-xs font-semibold text-slate-900">
                        Kakak: {item.kakakName}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {item.kakakMetaLabel}
                      </div>
                      <div className="text-xs text-slate-700 mt-1">
                        Ortu/Wali:{' '}
                        <span className="font-medium">{item.parentName}</span> ·{' '}
                        <span className="font-mono tabular-nums">
                          {item.parentPhone || '-'}
                        </span>
                      </div>
                      {item.domicileCity && (
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Domisili: {item.domicileCity}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <div className="space-y-1">
                        <select
                          aria-label={`Status follow-up ${item.siblingName}`}
                          disabled={isSaving}
                          value={item.followUpStatus}
                          onChange={(e) =>
                            handleStatusSelect(
                              item,
                              e.target.value as SiblingProspectStatus
                            )
                          }
                          className={`px-2.5 py-1.5 text-xs font-semibold border rounded-lg cursor-pointer focus:outline-none ${
                            STATUS_SELECT_STYLES[item.followUpStatus]
                          }`}
                        >
                          {SIBLING_PROSPECT_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {SIBLING_PROSPECT_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label={`Koreksi kelas ${item.siblingName}`}
                          disabled={isSaving}
                          value={normalizeSiblingGradeValue(item.actualGrade)}
                          onChange={(e) => handleGradeSelect(item, e.target.value)}
                          className="w-full px-2 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-teal-700 cursor-pointer"
                          title="Koreksi kelas asli saat dihubungi (bisa direvisi berulang kali)"
                        >
                          <option value="">
                            Belum Dikonfirmasi (Ikut Tahun Lahir)
                          </option>
                          {SIBLING_GRADE_OPTIONS.map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                        </select>
                        {isSaving && (
                          <div className="text-[10px] text-slate-500">
                            Menyimpan...
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {waUrl ? (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`Chat WhatsApp ke ${item.parentName} (${item.parentPhone})`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Chat WA</span>
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-400 bg-slate-100 border border-slate-200 rounded-lg">
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>No HP Kosong</span>
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => onEnrollSibling(item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Proses Daftar PSB</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
