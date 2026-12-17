import { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Download } from 'lucide-react';
import {
  Applicant,
  computeAnnualFeeSummary,
  computeReRegistrationDocsProgress,
  DEFAULT_ACADEMIC_YEAR,
  extractPromoDiscountTag,
  formatRupiah,
  Lead,
  LEAD_FOLLOWUP_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_OPTIONS,
  STATUS_LABELS,
  TargetLevel,
  TRACK_LABELS,
} from '../types/psb';
import {
  getApplicantAnnualFeeBasis,
  loadTuTariffs,
  TuTariffConfig,
} from '../services/tuFinanceService';
import { SiblingYearSummary } from '../utils/siblingProspects';
import { resolveApplicantMonthKey } from './MonthlyRegistrationRecap';

interface AnalyticsViewProps {
  applicants: Applicant[];
  leads: Lead[];
  activeYear?: string;
  tuTariffs?: TuTariffConfig;
  siblingYearSummaries?: SiblingYearSummary[];
  siblingAllYearsTotal?: number;
  unscheduledSiblingCount?: number;
  onSelectAcademicYear?: (year: string) => void;
  onOpenLeads?: () => void;
  readOnly?: boolean;
}

interface InfoSourceDetailItem {
  label: string;
  count: number;
}

interface InfoSourceGroup {
  label: string;
  count: number;
  details: InfoSourceDetailItem[];
  unspecifiedCount: number;
}

function groupAndCount(items: string[]): Array<{ label: string; count: number }> {
  const map = new Map<string, number>();
  items.forEach((raw) => {
    const key = raw.trim() || 'Tidak Diisi';
    map.set(key, (map.get(key) || 0) + 1);
  });
  return Array.from(map.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
}

function buildInfoSourceBreakdown(applicants: Applicant[]): InfoSourceGroup[] {
  const sourceMap = new Map<
    string,
    {
      count: number;
      detailMap: Map<string, { label: string; count: number }>;
      unspecifiedCount: number;
    }
  >();

  applicants.forEach((a) => {
    const source = (a.infoSource || '').trim() || 'Tidak Diisi';
    const rawDetail = (a.infoSourceDetail || '').trim();
    const entry = sourceMap.get(source) || {
      count: 0,
      detailMap: new Map<string, { label: string; count: number }>(),
      unspecifiedCount: 0,
    };

    entry.count += 1;
    if (rawDetail) {
      const normalizedKey = rawDetail.toLowerCase();
      const existingDetail = entry.detailMap.get(normalizedKey);
      if (existingDetail) {
        existingDetail.count += 1;
      } else {
        entry.detailMap.set(normalizedKey, { label: rawDetail, count: 1 });
      }
    } else {
      entry.unspecifiedCount += 1;
    }

    sourceMap.set(source, entry);
  });

  return Array.from(sourceMap.entries())
    .map(([label, entry]) => ({
      label,
      count: entry.count,
      unspecifiedCount: entry.unspecifiedCount,
      details: Array.from(entry.detailMap.values()).sort(
        (a, b) => b.count - a.count || a.label.localeCompare(b.label)
      ),
    }))
    .sort((a, b) => b.count - a.count);
}

function buildPromoDiscountBreakdown(
  applicants: Applicant[],
  hideNominal = false
): Array<{ label: string; count: number }> {
  const groups = new Map<
    string,
    { count: number; discounts: Map<string, number> }
  >();

  applicants.forEach((a) => {
    const promoName = (a.promoName || '').trim() || 'Reguler / Tanpa Promo';
    const discountTag = hideNominal ? '' : extractPromoDiscountTag(a.promoBenefit);
    const entry = groups.get(promoName) || {
      count: 0,
      discounts: new Map<string, number>(),
    };
    entry.count += 1;
    if (discountTag) {
      entry.discounts.set(discountTag, (entry.discounts.get(discountTag) || 0) + 1);
    }
    groups.set(promoName, entry);
  });

  return Array.from(groups.entries())
    .map(([promoName, entry]) => {
      const sortedDiscounts = Array.from(entry.discounts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([tag]) => tag);
      return {
        label:
          hideNominal || sortedDiscounts.length === 0
            ? promoName
            : `${promoName} (Diskon ${sortedDiscounts.join(', ')})`,
        count: entry.count,
      };
    })
    .sort((a, b) => b.count - a.count);
}

export function AnalyticsView({
  applicants,
  leads,
  activeYear,
  tuTariffs,
  siblingYearSummaries = [],
  siblingAllYearsTotal = 0,
  unscheduledSiblingCount = 0,
  onSelectAcademicYear,
  onOpenLeads,
  readOnly = false,
}: AnalyticsViewProps) {
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [annualProgressLevel, setAnnualProgressLevel] = useState<
    'ALL' | TargetLevel
  >('ALL');
  const [docProgressLevel, setDocProgressLevel] = useState<
    'ALL' | TargetLevel
  >('ALL');
  const effectiveTariffs = tuTariffs || loadTuTariffs();

  const toggleCardExpanded = (key: string) => {
    setExpandedCards((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const domicileBreakdown = groupAndCount(
    applicants.map((a) => `${a.domicileCity}, ${a.domicileProvince}`)
  );
  const externalSchoolApplicants = applicants.filter(
    (a) =>
      a.originSchoolLevel !== 'SMP IT (Internal)' &&
      a.track !== 'internal_sma'
  );
  const schoolBreakdown = groupAndCount(
    externalSchoolApplicants.map(
      (a) => `${a.originSchoolLevel} — ${a.originSchoolName}`
    )
  );
  const infoSourceApplicants = applicants.filter(
    (a) =>
      (a.infoSource || '').trim().toLowerCase() !== 'santri internal kelas ix'
  );
  const infoSourceGroups = buildInfoSourceBreakdown(infoSourceApplicants);
  const infoSourceTotal = infoSourceGroups.reduce(
    (sum, g) => sum + g.count,
    0
  );
  const reasonBreakdown = groupAndCount(
    applicants
      .filter((a) => a.status === 'ragu' || a.status === 'mengundurkan_diri')
      .map(
        (a) =>
          `[${STATUS_LABELS[a.status]}] ${a.statusCategoryReason || 'Alasan Khusus'}`
      )
  );

  // Kartu 1: Rekap Tahapan PSB
  const funnelRows = readOnly
    ? [
        { label: 'Kontak Leads', count: leads.length },
        { label: 'Mengisi Formulir', count: applicants.length },
        {
          label: 'Ikut Seleksi',
          count: applicants.filter(
            (a) => a.status === 'tes_seleksi' || a.status === 'diterima'
          ).length,
        },
        {
          label: 'Belum Tes Seleksi',
          count: applicants.filter(
            (a) => a.status === 'mendaftar' || a.status === 'ragu'
          ).length,
        },
        {
          label: 'Diterima',
          count: applicants.filter((a) => a.status === 'diterima').length,
        },
      ]
    : [
        { label: 'Kontak Leads', count: leads.length },
        { label: 'Mengisi Formulir', count: applicants.length },
        {
          label: 'Lunas Pendaftaran',
          count: applicants.filter((a) => a.paymentStatus !== 'belum_bayar')
            .length,
        },
        {
          label: 'Ikut Seleksi',
          count: applicants.filter(
            (a) => a.status === 'tes_seleksi' || a.status === 'diterima'
          ).length,
        },
        {
          label: 'Belum Tes Seleksi',
          count: applicants.filter(
            (a) => a.status === 'mendaftar' || a.status === 'ragu'
          ).length,
        },
        {
          label: 'Resmi Daftar Ulang',
          count: applicants.filter(
            (a) =>
              a.paymentStatus === 'lunas_daftar_ulang' &&
              a.status !== 'mengundurkan_diri'
          ).length,
        },
      ];
  const funnelTotal =
    leads.length > 0
      ? Math.max(leads.length, applicants.length)
      : applicants.length;

  const convertedLeads = leads.filter((l) => l.followUpStatus === 'dikonversi');
  const autoWalkInLeadsCount = convertedLeads.filter(
    (l) => l.isAutoFromRegistration === true
  ).length;
  const followUpConvertedLeadsCount =
    convertedLeads.length - autoWalkInLeadsCount;
  const leadConversionRate =
    leads.length > 0
      ? Math.round((convertedLeads.length / leads.length) * 100)
      : 0;
  const leadStatusRows = (
    ['dikonversi', 'berminat', 'sudah_diinfo', 'tidak_lanjut'] as const
  ).map((st) => ({
    label: LEAD_FOLLOWUP_LABELS[st],
    count: leads.filter((l) => l.followUpStatus === st).length,
  }));

  // Kartu 2: Status Pembayaran & Distribusi Promo
  const paymentRows = PAYMENT_STATUS_OPTIONS.map((pst) => ({
    label: PAYMENT_STATUS_LABELS[pst],
    count: applicants.filter((a) => a.paymentStatus === pst).length,
  }));

  const paidApplicants = applicants.filter(
    (a) => a.paymentStatus !== 'belum_bayar'
  );
  const totalRegistrationRevenue = paidApplicants.reduce(
    (sum, a) => sum + (Number.isFinite(a.registrationFeeAmount) ? a.registrationFeeAmount : 0),
    0
  );
  const promoDiscountRows = buildPromoDiscountBreakdown(applicants, readOnly);

  // Progres Pembayaran Awal Tahun (Privasi Nominal: hanya persentase)
  const annualProgressMap = new Map<string, number>();
  applicants.forEach((a) => {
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
    annualProgressMap.set(a.id, summary.progressPct);
  });

  const annualProgressRows = applicants
    .filter(
      (a) =>
        a.status !== 'mengundurkan_diri' &&
        (annualProgressLevel === 'ALL' || a.targetLevel === annualProgressLevel)
    )
    .map((a) => ({
      id: a.id,
      fullName: a.fullName,
      targetLevel: a.targetLevel,
      progressPct: annualProgressMap.get(a.id) ?? 0,
    }))
    .sort(
      (a, b) =>
        b.progressPct - a.progressPct ||
        a.fullName.localeCompare(b.fullName, 'id')
    );

  const docProgressRows = applicants
    .filter((a) => {
      if (a.status === 'mengundurkan_diri') return false;
      if (docProgressLevel !== 'ALL' && a.targetLevel !== docProgressLevel) {
        return false;
      }
      const prog = computeReRegistrationDocsProgress(
        a.reRegistrationDocs,
        a.track
      );
      return a.status === 'diterima' || prog.checkedCount > 0;
    })
    .map((a) => {
      const prog = computeReRegistrationDocsProgress(
        a.reRegistrationDocs,
        a.track
      );
      return {
        id: a.id,
        fullName: a.fullName,
        targetLevel: a.targetLevel,
        checkedCount: prog.checkedCount,
        totalCount: prog.totalCount,
        progressPct: prog.progressPct,
        isComplete: prog.isComplete,
        missingLabels: prog.missingLabels,
      };
    })
    .sort(
      (a, b) =>
        b.progressPct - a.progressPct ||
        a.fullName.localeCompare(b.fullName, 'id')
    );

  const handleExportCsv = () => {
    const headers = [
      'Tahun Ajaran',
      'Kode Pendaftaran',
      'Nama Santri',
      'Gender',
      'Jalur',
      'Jenjang Tujuan',
      'Asal Kelas 9',
      'Kota Domisili',
      'Provinsi Domisili',
      'Jenjang Asal Sekolah',
      'Nama Sekolah Asal',
      'Program Promo Awal Tahun',
      ...(readOnly ? [] : ['Persentase Diskon Promo', 'Rincian Potongan Promo']),
      'Sumber Info Pesantren',
      'Detail Sumber Info',
      'Nama Wali',
      'No WA Wali',
      'Status Proses',
      ...(readOnly ? [] : ['Status Pembayaran', 'Progres Pembayaran Awal Tahun (%)']),
      'Kelengkapan Berkas Daftar Ulang',
      'Progres Berkas Daftar Ulang (%)',
      'Kategori Alasan',
      'Rincian Alasan',
      'Jadwal Seleksi',
      'Tanggal Pendaftaran',
    ];

    const escapeCsv = (val: string) =>
      `"${(val || '').replace(/"/g, '""')}"`;

    const rows = applicants.map((a) => {
      const docProg = computeReRegistrationDocsProgress(
        a.reRegistrationDocs,
        a.track
      );
      return [
        a.academicYear,
        a.registrationCode,
        a.fullName,
        a.gender,
        TRACK_LABELS[a.track],
        a.targetLevel,
        a.originClass,
        a.domicileCity,
        a.domicileProvince,
        a.originSchoolLevel,
        a.originSchoolName,
        a.promoName,
        ...(readOnly
          ? []
          : [extractPromoDiscountTag(a.promoBenefit), a.promoBenefit]),
        a.infoSource,
        a.infoSourceDetail || '',
        a.parentName,
        a.parentPhone,
        STATUS_LABELS[a.status],
        ...(readOnly
          ? []
          : [
              PAYMENT_STATUS_LABELS[a.paymentStatus],
              `${annualProgressMap.get(a.id) ?? 0}%`,
            ]),
        `${docProg.checkedCount}/${docProg.totalCount}`,
        `${docProg.progressPct}%`,
        a.statusCategoryReason,
        a.statusReason,
        a.selectionSchedule,
        a.registrationDate || resolveApplicantMonthKey(a),
      ]
        .map(escapeCsv)
        .join(',');
    });

    const csv = [headers.map(escapeCsv).join(','), ...rows].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const yearSlug =
      activeYear && activeYear !== 'ALL'
        ? `ta-${activeYear.replace('/', '-')}-`
        : '';
    link.href = url;
    link.download = `rekap-psb-pesantren-${yearSlug}${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const renderProgressRows = (
    rows: Array<{ label: string; count: number }>,
    total: number,
    barColorClass = 'bg-teal-600'
  ) => (
    <div className="space-y-3">
      {rows.map((row) => {
        const pct =
          total > 0 ? Math.min(100, Math.round((row.count / total) * 100)) : 0;
        return (
          <div key={row.label} className="space-y-1">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-800 font-medium truncate">
                {row.label}
              </span>
              <span className="font-mono tabular-nums text-slate-600 shrink-0">
                {row.count} ({pct}%)
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full ${barColorClass} rounded-full`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );

  const renderRankingCard = (
    title: string,
    subtitle: string,
    rows: Array<{ label: string; count: number }>,
    total: number,
    options?: {
      limit?: number;
      barColorClass?: string;
      collapsible?: boolean;
      countUnit?: string;
    }
  ) => {
    const defaultLimit = options?.limit ?? 5;
    const isCollapsible = options?.collapsible !== false && rows.length > defaultLimit;
    const isExpanded = Boolean(expandedCards[title]);
    const visibleRows =
      isCollapsible && isExpanded ? rows : rows.slice(0, defaultLimit);

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {subtitle}
              {rows.length > 0 && options?.countUnit
                ? ` · ${rows.length} ${options.countUnit}`
                : ''}
            </p>
          </div>
          {isCollapsible && (
            <button
              type="button"
              onClick={() => toggleCardExpanded(title)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isExpanded ? (
                <>
                  <span>Ringkas ({defaultLimit})</span>
                  <ChevronUp className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  <span>Lihat Semua ({rows.length})</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          )}
        </div>
        {visibleRows.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">Belum ada data tersedia.</p>
        ) : (
          renderProgressRows(
            visibleRows,
            total,
            options?.barColorClass || 'bg-teal-600'
          )
        )}
      </div>
    );
  };

  const infoSourceCardTitle = 'Sumber Informasi Pesantren';
  const infoSourceDefaultLimit = 5;
  const isInfoSourceExpanded = Boolean(expandedCards[infoSourceCardTitle]);
  const visibleInfoSources =
    infoSourceGroups.length > infoSourceDefaultLimit && !isInfoSourceExpanded
      ? infoSourceGroups.slice(0, infoSourceDefaultLimit)
      : infoSourceGroups;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Laporan Analitik Domisili, Asal Sekolah, Promo &amp; Sumber Informasi
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {activeYear
              ? `${activeYear === 'ALL' ? 'Semua Tahun Ajaran' : `PSB TA ${activeYear}`} · `
              : ''}
            Total {applicants.length} pendaftar terdaftar dan {leads.length} kontak leads tercatat
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={applicants.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download CSV Pendaftar</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {renderRankingCard(
          'Sebaran Domisili Pendaftar',
          'Kota / Kabupaten dan Provinsi asal calon santri',
          domicileBreakdown,
          applicants.length,
          { countUnit: 'wilayah tercatat' }
        )}

        {/* Kartu Sumber Informasi Pesantren + Rincian Detail per Sumber */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {infoSourceCardTitle}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Kanal informasi beserta rincian detail per sumber yang diisi pendaftar
                {infoSourceGroups.length > 0
                  ? ` · ${infoSourceGroups.length} sumber`
                  : ''}
              </p>
            </div>
            {infoSourceGroups.length > infoSourceDefaultLimit && (
              <button
                type="button"
                onClick={() => toggleCardExpanded(infoSourceCardTitle)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isInfoSourceExpanded ? (
                  <>
                    <span>Ringkas ({infoSourceDefaultLimit})</span>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <span>Lihat Semua ({infoSourceGroups.length})</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            )}
          </div>

          {visibleInfoSources.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">Belum ada data tersedia.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {visibleInfoSources.map((group) => {
                const pct =
                  infoSourceTotal > 0
                    ? Math.min(
                        100,
                        Math.round((group.count / infoSourceTotal) * 100)
                      )
                    : 0;
                return (
                  <div
                    key={group.label}
                    className="py-3 first:pt-0 last:pb-0 space-y-2"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="text-slate-900 font-semibold truncate">
                          {group.label}
                        </span>
                        <span className="font-mono tabular-nums text-slate-700 font-semibold shrink-0">
                          {group.count} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-teal-600 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {group.details.length > 0 ? (() => {
                      const detailLimit = 3;
                      const detailKey = `info_detail:${group.label}`;
                      const isDetailCollapsible = group.details.length > detailLimit;
                      const isDetailExpanded = Boolean(expandedCards[detailKey]);
                      const visibleDetails =
                        isDetailCollapsible && !isDetailExpanded
                          ? group.details.slice(0, detailLimit)
                          : group.details;

                      return (
                        <div className="pl-3 space-y-1">
                          {visibleDetails.map((d) => (
                            <div
                              key={`${group.label}-${d.label}`}
                              className="flex items-baseline justify-between gap-3 text-[11px] text-slate-600"
                            >
                              <span className="truncate">· {d.label}</span>
                              <span className="font-mono tabular-nums text-slate-500 shrink-0">
                                {d.count} pendaftar
                              </span>
                            </div>
                          ))}
                          {isDetailCollapsible && (
                            <div className="pt-0.5">
                              <button
                                type="button"
                                onClick={() => toggleCardExpanded(detailKey)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-900 hover:underline cursor-pointer"
                              >
                                {isDetailExpanded ? (
                                  <>
                                    <span>Ringkas ({detailLimit})</span>
                                    <ChevronUp className="w-3 h-3" />
                                  </>
                                ) : (
                                  <>
                                    <span>Lihat Semua ({group.details.length})</span>
                                    <ChevronDown className="w-3 h-3" />
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                          {group.unspecifiedCount > 0 && (
                            <div className="flex items-baseline justify-between gap-3 text-[11px] text-slate-400">
                              <span>· Tanpa rincian detail</span>
                              <span className="font-mono tabular-nums shrink-0">
                                {group.unspecifiedCount} pendaftar
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })() : (
                      <div className="pl-3 text-[11px] text-slate-400">
                        Belum ada rincian detail sumber diisi ({group.count} pendaftar)
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {renderRankingCard(
          'Jenjang & Asal Sekolah',
          'Menampilkan asal sekolah pendaftar eksternal (tanpa SMP IT Internal)',
          schoolBreakdown,
          externalSchoolApplicants.length,
          { countUnit: 'asal sekolah tercatat' }
        )}
        {renderRankingCard(
          'Rekap Kategori Alasan Ragu & Mengundurkan Diri',
          'Faktor utama keraguan maupun pengunduran diri calon santri',
          reasonBreakdown,
          applicants.filter(
            (a) => a.status === 'ragu' || a.status === 'mengundurkan_diri'
          ).length
        )}
      </div>

      {/* Rekap Tahapan PSB & Status Pembayaran & Distribusi Promo */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="space-y-6">
          {renderRankingCard(
            'Rekap Tahapan PSB',
            'Tahapan mulai dari kontak leads hingga resmi daftar ulang',
            funnelRows,
            funnelTotal,
            {
              barColorClass: 'bg-emerald-600',
            }
          )}

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Rekap Status &amp; Konversi Leads
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Tingkat konversi menjadi pendaftar:{' '}
                  <span className="font-bold text-emerald-700 font-mono">
                    {leadConversionRate}%
                  </span>{' '}
                  ({convertedLeads.length}/{leads.length} kontak leads)
                </p>
              </div>
              {onOpenLeads && (
                <button
                  type="button"
                  onClick={onOpenLeads}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer whitespace-nowrap"
                >
                  <span>Kelola Leads</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {leads.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                Belum ada data kontak leads tercatat.
              </p>
            ) : (
              <>
                {renderProgressRows(
                  leadStatusRows,
                  leads.length,
                  'bg-teal-600'
                )}
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                  <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200">
                    <div className="text-[11px] font-medium text-emerald-800">
                      Sudah Mendaftar (Dari Follow-up)
                    </div>
                    <div className="text-base font-bold text-emerald-900 font-mono tabular-nums mt-0.5">
                      {followUpConvertedLeadsCount}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-sky-50/70 border border-sky-200">
                    <div className="text-[11px] font-medium text-sky-800">
                      Auto dari Pendaftaran (Walk-in)
                    </div>
                    <div className="text-base font-bold text-sky-900 font-mono tabular-nums mt-0.5">
                      {autoWalkInLeadsCount}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Kartu Status Pembayaran & Distribusi Promo */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {readOnly
                ? 'Distribusi Program Promo'
                : 'Status Pembayaran & Distribusi Promo'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {readOnly
                ? 'Rekap pemakaian program promo oleh pendaftar (nominal disembunyikan di Mode Hanya Baca)'
                : 'Rekap jenjang status pembayaran, pemasukan biaya pendaftaran, dan rincian diskon promo'}
            </p>
          </div>

          {!readOnly && (
            <>
              {renderProgressRows(paymentRows, applicants.length, 'bg-emerald-600')}

              <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-emerald-900">
                    Total Pemasukan Biaya Pendaftaran
                  </div>
                  <div className="text-[11px] text-emerald-700 mt-0.5 tabular-nums">
                    Dihitung dari {paidApplicants.length} pendaftar berstatus selain Belum Bayar
                  </div>
                </div>
                <div className="text-lg font-bold font-mono tabular-nums text-emerald-800">
                  {formatRupiah(totalRegistrationRevenue)}
                </div>
              </div>
            </>
          )}

          {(() => {
            const promoCardKey = 'Rincian Pemakaian Promo';
            const promoDefaultLimit = 5;
            const isPromoCollapsible = promoDiscountRows.length > promoDefaultLimit;
            const isPromoExpanded = Boolean(expandedCards[promoCardKey]);
            const visiblePromoRows =
              isPromoCollapsible && !isPromoExpanded
                ? promoDiscountRows.slice(0, promoDefaultLimit)
                : promoDiscountRows;

            return (
              <div className={`${readOnly ? '' : 'pt-2 border-t border-slate-100 '}space-y-3`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">
                      {readOnly
                        ? 'Rincian Pemakaian Program Promo'
                        : 'Rincian Pemakaian Promo & Persentase Diskon'}
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {readOnly
                        ? 'Jumlah pemakaian tiap nama promo oleh pendaftar'
                        : 'Jumlah pemakaian tiap nama promo beserta besaran potongannya'}
                    </p>
                  </div>
                  {isPromoCollapsible && (
                    <button
                      type="button"
                      onClick={() => toggleCardExpanded(promoCardKey)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {isPromoExpanded ? (
                        <>
                          <span>Ringkas ({promoDefaultLimit})</span>
                          <ChevronUp className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          <span>Lihat Semua ({promoDiscountRows.length})</span>
                          <ChevronDown className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  )}
                </div>
                {visiblePromoRows.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    Belum ada data pendaftar tersedia.
                  </p>
                ) : (
                  renderProgressRows(
                    visiblePromoRows,
                    applicants.length,
                    'bg-emerald-600'
                  )
                )}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Kartu Rekap Progres Pembayaran Awal Tahun (Khusus Admin) */}
      {!readOnly && (() => {
        const annualCardKey = 'Rekap Progres Pembayaran Awal Tahun';
        const annualDefaultLimit = 5;
        const isAnnualCollapsible = annualProgressRows.length > annualDefaultLimit;
        const isAnnualExpanded = Boolean(expandedCards[annualCardKey]);
        const visibleAnnualRows =
          isAnnualCollapsible && !isAnnualExpanded
            ? annualProgressRows.slice(0, annualDefaultLimit)
            : annualProgressRows;

        return (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Rekap Progres Pembayaran Awal Tahun
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Persentase capaian daftar ulang per santri ·{' '}
                  {annualProgressRows.length} santri (diurutkan dari persentase
                  tertinggi · tanpa menampilkan nominal rupiah)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isAnnualCollapsible && (
                  <button
                    type="button"
                    onClick={() => toggleCardExpanded(annualCardKey)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2.5 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isAnnualExpanded ? (
                      <>
                        <span>Ringkas ({annualDefaultLimit})</span>
                        <ChevronUp className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        <span>Lihat Semua ({annualProgressRows.length})</span>
                        <ChevronDown className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                )}

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['ALL', 'SMP IT', 'SMA IT'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setAnnualProgressLevel(lvl)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        annualProgressLevel === lvl
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lvl === 'ALL' ? 'Semua Jenjang' : lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {visibleAnnualRows.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                Belum ada data santri aktif untuk ditampilkan.
              </p>
            ) : (
              <>
                <div className="divide-y divide-slate-100">
                  {visibleAnnualRows.map((row) => (
                    <div
                      key={row.id}
                      className="py-3 first:pt-0 last:pb-0 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-semibold text-slate-900 truncate">
                            {row.fullName}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500 shrink-0">
                            · {row.targetLevel}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums font-bold text-emerald-700 shrink-0">
                          {row.progressPct}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full transition-all"
                          style={{ width: `${row.progressPct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {isAnnualCollapsible && (
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="tabular-nums">
                      Menampilkan {visibleAnnualRows.length} dari{' '}
                      {annualProgressRows.length} santri
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleCardExpanded(annualCardKey)}
                      className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-900 hover:underline cursor-pointer"
                    >
                      <span>
                        {isAnnualExpanded
                          ? `Ringkas menjadi ${annualDefaultLimit} santri`
                          : `Lihat seluruh ${annualProgressRows.length} santri`}
                      </span>
                      {isAnnualExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        );
      })()}

      {/* Kartu Rekap Progres Daftar Ulang Berkas */}
      {(() => {
        const docsCardKey = 'Rekap Progres Daftar Ulang Berkas';
        const docsDefaultLimit = 5;
        const isDocsCollapsible = docProgressRows.length > docsDefaultLimit;
        const isDocsExpanded = Boolean(expandedCards[docsCardKey]);
        const visibleDocRows =
          isDocsCollapsible && !isDocsExpanded
            ? docProgressRows.slice(0, docsDefaultLimit)
            : docProgressRows;
        const completeDocsCount = docProgressRows.filter(
          (r) => r.isComplete
        ).length;

        return (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Rekap Progres Daftar Ulang Berkas
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Kelengkapan 6 berkas wajib santri diterima (KTP Ortu, KK, MOU, NISN, Raport 3 Smt, Ijazah) ·{' '}
                  {completeDocsCount}/{docProgressRows.length} lengkap (100%)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isDocsCollapsible && (
                  <button
                    type="button"
                    onClick={() => toggleCardExpanded(docsCardKey)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2.5 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isDocsExpanded ? (
                      <>
                        <span>Ringkas ({docsDefaultLimit})</span>
                        <ChevronUp className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        <span>Lihat Semua ({docProgressRows.length})</span>
                        <ChevronDown className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                )}

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['ALL', 'SMP IT', 'SMA IT'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setDocProgressLevel(lvl)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        docProgressLevel === lvl
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lvl === 'ALL' ? 'Semua Jenjang' : lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {visibleDocRows.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                Belum ada santri berstatus Diterima untuk dipantau kelengkapan berkasnya.
              </p>
            ) : (
              <>
                <div className="divide-y divide-slate-100">
                  {visibleDocRows.map((row) => (
                    <div
                      key={row.id}
                      className="py-3 first:pt-0 last:pb-0 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-semibold text-slate-900 truncate">
                            {row.fullName}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500 shrink-0">
                            · {row.targetLevel}
                          </span>
                        </div>
                        <span
                          className={`font-mono tabular-nums font-bold shrink-0 ${
                            row.isComplete
                              ? 'text-emerald-700'
                              : 'text-teal-800'
                          }`}
                        >
                          {row.checkedCount}/{row.totalCount} ({row.progressPct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            row.isComplete ? 'bg-emerald-600' : 'bg-teal-600'
                          }`}
                          style={{ width: `${row.progressPct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {isDocsCollapsible && (
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="tabular-nums">
                      Menampilkan {visibleDocRows.length} dari{' '}
                      {docProgressRows.length} santri
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleCardExpanded(docsCardKey)}
                      className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-900 hover:underline cursor-pointer"
                    >
                      <span>
                        {isDocsExpanded
                          ? `Ringkas menjadi ${docsDefaultLimit} santri`
                          : `Lihat seluruh ${docProgressRows.length} santri`}
                      </span>
                      {isDocsExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        );
      })()}

      {!readOnly && (
        <div className="bg-white border border-amber-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 bg-amber-50/80 border-b border-amber-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                🔔 Rekap Prospek Adik Santri per Tahun Ajaran (PSB Lanjutan)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                Rekap otomatis adik kandung dari Santri Aktif &amp; Pendaftar PSB mulai TA 2027/2028 ke atas (estimasi Tahun Lahir + 12 SMP IT / + 15 SMA IT &amp; koreksi kelas asli) · Total lintas TA:{' '}
                <span className="font-bold text-slate-900 font-mono">
                  {siblingAllYearsTotal}
                </span>{' '}
                prospek unik
              </p>
            </div>
            {onOpenLeads && (
              <button
                type="button"
                onClick={onOpenLeads}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Buka Daftar Follow-Up (Input Lead)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {siblingYearSummaries.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">
              Belum ada prospek adik santri yang memiliki tahun lahir atau target TA PSB tercatat.
              {unscheduledSiblingCount > 0 && (
                <>
                  {' '}
                  Terdapat <span className="font-semibold text-amber-900">{unscheduledSiblingCount}</span> data saudara di Santri Aktif yang belum diisi Tahun Lahir / Target TA.
                </>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Tahun Ajaran Target</th>
                    <th className="py-2.5 px-4 text-center">Target SMP IT</th>
                    <th className="py-2.5 px-4 text-center">Target SMA IT</th>
                    <th className="py-2.5 px-4 text-center">Total Prospek</th>
                    <th className="py-2.5 px-4 text-center">Belum Dihubungi</th>
                    <th className="py-2.5 px-4 text-center">Sudah Dihubungi</th>
                    <th className="py-2.5 px-4 text-center">Akan Daftar</th>
                    <th className="py-2.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {siblingYearSummaries.map((row) => {
                    const isCurrent = activeYear === row.year;
                    return (
                      <tr
                        key={row.year}
                        className={isCurrent ? 'bg-teal-50/50' : 'hover:bg-slate-50/70'}
                      >
                        <td className="py-3 px-4 font-mono font-bold text-slate-900 whitespace-nowrap">
                          TA {row.year}
                          {isCurrent && (
                            <span className="ml-2 inline-flex items-center px-1.5 py-0.5 text-[10px] font-sans font-bold bg-teal-100 text-teal-800 rounded">
                              TA Aktif
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center font-mono tabular-nums text-sky-800 font-semibold">
                          {row.smpCount}
                        </td>
                        <td className="py-3 px-4 text-center font-mono tabular-nums text-indigo-800 font-semibold">
                          {row.smaCount}
                        </td>
                        <td className="py-3 px-4 text-center font-mono tabular-nums font-bold text-slate-900">
                          {row.total}
                        </td>
                        <td className="py-3 px-4 text-center font-mono tabular-nums text-amber-900 font-semibold">
                          {row.belumDihubungi}
                        </td>
                        <td className="py-3 px-4 text-center font-mono tabular-nums text-sky-800 font-semibold">
                          {row.sudahDihubungi}
                        </td>
                        <td className="py-3 px-4 text-center font-mono tabular-nums text-emerald-800 font-semibold">
                          {row.akanDaftar}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectAcademicYear?.(row.year);
                              onOpenLeads?.();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors cursor-pointer"
                          >
                            <span>Lihat &amp; Follow-Up</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
