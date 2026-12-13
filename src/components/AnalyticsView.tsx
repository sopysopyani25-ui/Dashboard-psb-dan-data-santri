import { Download } from 'lucide-react';
import {
  Applicant,
  formatRupiah,
  Lead,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_OPTIONS,
  STATUS_LABELS,
  TRACK_LABELS,
} from '../types/psb';
import { resolveApplicantMonthKey } from './MonthlyRegistrationRecap';

interface AnalyticsViewProps {
  applicants: Applicant[];
  leads: Lead[];
  activeYear?: string;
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

function extractPromoDiscountTag(promoBenefit: string): string {
  const clean = (promoBenefit || '').trim();
  if (!clean) return '0%';
  const pctMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (pctMatch) {
    return `${pctMatch[1]}%`;
  }
  if (/gratis/i.test(clean)) return 'Gratis / 100%';
  if (/tanpa\s*potongan|reguler|standar/i.test(clean)) return '0%';
  return clean;
}

function buildPromoDiscountBreakdown(
  applicants: Applicant[]
): Array<{ label: string; count: number }> {
  const groups = new Map<
    string,
    { count: number; discounts: Map<string, number> }
  >();

  applicants.forEach((a) => {
    const promoName = (a.promoName || '').trim() || 'Reguler / Tanpa Promo';
    const discountTag = extractPromoDiscountTag(a.promoBenefit);
    const entry = groups.get(promoName) || {
      count: 0,
      discounts: new Map<string, number>(),
    };
    entry.count += 1;
    entry.discounts.set(discountTag, (entry.discounts.get(discountTag) || 0) + 1);
    groups.set(promoName, entry);
  });

  return Array.from(groups.entries())
    .map(([promoName, entry]) => {
      const sortedDiscounts = Array.from(entry.discounts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([tag]) => tag);
      return {
        label: `${promoName} (Diskon ${sortedDiscounts.join(', ')})`,
        count: entry.count,
      };
    })
    .sort((a, b) => b.count - a.count);
}

export function AnalyticsView({
  applicants,
  leads,
  activeYear,
}: AnalyticsViewProps) {
  const domicileBreakdown = groupAndCount(
    applicants.map((a) => `${a.domicileCity}, ${a.domicileProvince}`)
  );
  const schoolBreakdown = groupAndCount(
    applicants.map((a) => `${a.originSchoolLevel} — ${a.originSchoolName}`)
  );
  const infoSourceBreakdown = groupAndCount(applicants.map((a) => a.infoSource));
  const reasonBreakdown = groupAndCount(
    applicants
      .filter((a) => a.status === 'ragu' || a.status === 'mengundurkan_diri')
      .map(
        (a) =>
          `[${STATUS_LABELS[a.status]}] ${a.statusCategoryReason || 'Alasan Khusus'}`
      )
  );

  // Kartu 1: Corong Konversi Pendaftaran
  const funnelRows = [
    { label: 'Kontak Leads', count: leads.length },
    { label: 'Mengisi Formulir', count: applicants.length },
    {
      label: 'Lunas Pendaftaran',
      count: applicants.filter((a) => a.paymentStatus !== 'belum_bayar').length,
    },
    {
      label: 'Ikut Seleksi',
      count: applicants.filter(
        (a) => a.status === 'tes_seleksi' || a.status === 'diterima'
      ).length,
    },
    {
      label: 'Lulus Seleksi',
      count: applicants.filter((a) => a.status === 'diterima').length,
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

  // Kartu 2: Komposisi Jenjang & Gender
  const levelGenderRows = [
    {
      label: 'SMP IT - Putra',
      count: applicants.filter(
        (a) => a.targetLevel === 'SMP IT' && a.gender === 'Putra'
      ).length,
    },
    {
      label: 'SMP IT - Putri',
      count: applicants.filter(
        (a) => a.targetLevel === 'SMP IT' && a.gender === 'Putri'
      ).length,
    },
    {
      label: 'SMA IT - Putra',
      count: applicants.filter(
        (a) => a.targetLevel === 'SMA IT' && a.gender === 'Putra'
      ).length,
    },
    {
      label: 'SMA IT - Putri',
      count: applicants.filter(
        (a) => a.targetLevel === 'SMA IT' && a.gender === 'Putri'
      ).length,
    },
  ];

  // Kartu 3: Status Pembayaran & Distribusi Promo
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
  const promoDiscountRows = buildPromoDiscountBreakdown(applicants);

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
      'Persentase Diskon Promo',
      'Rincian Potongan Promo',
      'Sumber Info Pesantren',
      'Detail Sumber Info',
      'Nama Wali',
      'No WA Wali',
      'Status Proses',
      'Status Pembayaran',
      'Nominal Biaya Pendaftaran (Rp)',
      'Kategori Alasan',
      'Rincian Alasan',
      'Jadwal Seleksi',
      'Tanggal Pendaftaran',
    ];

    const escapeCsv = (val: string) =>
      `"${(val || '').replace(/"/g, '""')}"`;

    const rows = applicants.map((a) =>
      [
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
        extractPromoDiscountTag(a.promoBenefit),
        a.promoBenefit,
        a.infoSource,
        a.infoSourceDetail || '',
        a.parentName,
        a.parentPhone,
        STATUS_LABELS[a.status],
        PAYMENT_STATUS_LABELS[a.paymentStatus],
        String(a.registrationFeeAmount),
        a.statusCategoryReason,
        a.statusReason,
        a.selectionSchedule,
        a.registrationDate || resolveApplicantMonthKey(a),
      ]
        .map(escapeCsv)
        .join(',')
    );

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
    options?: { limit?: number; barColorClass?: string }
  ) => {
    const visibleRows =
      options?.limit === undefined ? rows.slice(0, 8) : rows.slice(0, options.limit);
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {renderRankingCard(
          'Sebaran Domisili Pendaftar',
          'Kota / Kabupaten dan Provinsi asal calon santri',
          domicileBreakdown,
          applicants.length
        )}
        {renderRankingCard(
          'Sumber Informasi Pesantren',
          'Kanal informasi yang membawa calon wali santri mendaftar',
          infoSourceBreakdown,
          applicants.length
        )}
        {renderRankingCard(
          'Jenjang & Asal Sekolah',
          'Asal sekolah pendaftar internal maupun eksternal',
          schoolBreakdown,
          applicants.length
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

      {/* 3 Kartu Analitik Baru */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {renderRankingCard(
          'Corong Konversi Pendaftaran',
          'Tahapan konversi mulai dari kontak leads hingga resmi daftar ulang',
          funnelRows,
          funnelTotal,
          { limit: funnelRows.length, barColorClass: 'bg-emerald-600' }
        )}

        {renderRankingCard(
          'Komposisi Jenjang & Gender',
          'Sebaran pendaftar berdasarkan jenjang tujuan dan jenis kelamin',
          levelGenderRows,
          applicants.length,
          { limit: levelGenderRows.length, barColorClass: 'bg-emerald-600' }
        )}
      </div>

      {/* Kartu 3: Status Pembayaran & Distribusi Promo */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Status Pembayaran &amp; Distribusi Promo
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Rekap jenjang status pembayaran, pemasukan biaya pendaftaran, dan rincian diskon promo
          </p>
        </div>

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

        <div className="pt-2 border-t border-slate-100 space-y-3">
          <div>
            <h4 className="text-xs font-bold text-slate-800">
              Rincian Pemakaian Promo &amp; Persentase Diskon
            </h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Jumlah pemakaian tiap nama promo beserta besaran persentase potongannya
            </p>
          </div>
          {promoDiscountRows.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              Belum ada data pendaftar tersedia.
            </p>
          ) : (
            renderProgressRows(
              promoDiscountRows,
              applicants.length,
              'bg-emerald-600'
            )
          )}
        </div>
      </div>
    </div>
  );
}
