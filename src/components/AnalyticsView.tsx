import { Download } from 'lucide-react';
import {
  Applicant,
  Lead,
  STATUS_LABELS,
  TRACK_LABELS,
} from '../types/psb';
import {
  MonthlyRegistrationRecap,
  resolveApplicantMonthKey,
} from './MonthlyRegistrationRecap';

interface AnalyticsViewProps {
  applicants: Applicant[];
  leads: Lead[];
  activeYear: string;
  availableYears: string[];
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

export function AnalyticsView({
  applicants,
  leads,
  activeYear,
  availableYears,
}: AnalyticsViewProps) {
  const domicileBreakdown = groupAndCount(
    applicants.map((a) => `${a.domicileCity}, ${a.domicileProvince}`)
  );
  const schoolBreakdown = groupAndCount(
    applicants.map((a) => `${a.originSchoolLevel} — ${a.originSchoolName}`)
  );
  const promoBreakdown = groupAndCount(applicants.map((a) => a.promoName));
  const infoSourceBreakdown = groupAndCount(applicants.map((a) => a.infoSource));
  const reasonBreakdown = groupAndCount(
    applicants
      .filter((a) => a.status === 'ragu' || a.status === 'mengundurkan_diri')
      .map(
        (a) =>
          `[${STATUS_LABELS[a.status]}] ${a.statusCategoryReason || 'Alasan Khusus'}`
      )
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
      'Rincian Potongan Promo',
      'Sumber Info Pesantren',
      'Detail Sumber Info',
      'Nama Wali',
      'No WA Wali',
      'Status Proses',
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
        a.promoBenefit,
        a.infoSource,
        a.infoSourceDetail || '',
        a.parentName,
        a.parentPhone,
        STATUS_LABELS[a.status],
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
    link.href = url;
    link.download = `rekap-psb-pesantren-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const renderRankingCard = (
    title: string,
    subtitle: string,
    rows: Array<{ label: string; count: number }>,
    total: number
  ) => (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
      <div>
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
      </div>
      {rows.length === 0 ? (
        <p className="text-xs text-slate-500 py-4">Belum ada data tersedia.</p>
      ) : (
        <div className="space-y-3">
          {rows.slice(0, 8).map((row) => {
            const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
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
                    className="h-full bg-teal-600 rounded-full"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Laporan Analitik Domisili, Asal Sekolah, Promo & Sumber Informasi
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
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
          'Efektivitas Program Promo Awal Tahun',
          'Program promo awal tahun yang paling banyak digunakan',
          promoBreakdown,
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
      </div>

      <MonthlyRegistrationRecap
        applicants={applicants}
        activeYear={activeYear}
        availableYears={availableYears}
      />

      {renderRankingCard(
        'Rekap Kategori Alasan Ragu & Mengundurkan Diri',
        'Faktor utama keraguan maupun pengunduran diri calon santri',
        reasonBreakdown,
        applicants.filter(
          (a) => a.status === 'ragu' || a.status === 'mengundurkan_diri'
        ).length
      )}
    </div>
  );
}
