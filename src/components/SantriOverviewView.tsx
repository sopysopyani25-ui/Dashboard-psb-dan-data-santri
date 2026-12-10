import { ArrowRight, Database, Download, Plus } from 'lucide-react';
import {
  ActiveStudent,
  GradeLevel,
  PROGRAM_TRACK_OPTIONS,
  SantriActiveTab,
  SMA_GRADES,
  SMP_GRADES,
  STUDENT_STATUS_LABELS,
  StudentStatus,
} from '../types/santri';

interface SantriOverviewViewProps {
  students: ActiveStudent[];
  activeYear: string;
  loading: boolean;
  canSeed: boolean;
  seeding: boolean;
  onSeedSample: () => void;
  onNavigateTab: (tab: SantriActiveTab) => void;
  onOpenNewStudent: (unitLevel?: 'SMP IT' | 'SMA IT') => void;
  onEditStudent: (student: ActiveStudent) => void;
}

function formatPercent(part: number, whole: number): string {
  if (whole === 0) return '0.0%';
  return `${((part / whole) * 100).toFixed(1)}%`;
}

function countGender(list: ActiveStudent[]) {
  let putra = 0;
  let putri = 0;
  for (const s of list) {
    if (s.gender === 'Putra') putra += 1;
    else putri += 1;
  }
  return { putra, putri, total: putra + putri };
}

export function exportSantriCsv(students: ActiveStudent[], yearLabel: string) {
  const headers = [
    'Tahun Ajaran',
    'NIS',
    'Nama Lengkap',
    'Gender',
    'Jenjang Unit',
    'Tingkat Kelas',
    'Rombel / Kelas',
    'Asrama / Kamar',
    'Program Pembinaan',
    'Daerah Asal',
    'Nama Wali',
    'No HP Wali',
    'Status Santri',
    'Catatan',
  ];
  const esc = (val: string) => `"${(val || '').replace(/"/g, '""')}"`;
  const rows = students.map((s) => [
    esc(s.academicYear),
    esc(s.nis),
    esc(s.fullName),
    esc(s.gender),
    esc(s.unitLevel),
    esc(s.gradeLevel),
    esc(s.className),
    esc(s.dormitoryRoom),
    esc(s.programTrack),
    esc(s.originRegion),
    esc(s.guardianName),
    esc(s.guardianPhone),
    esc(STUDENT_STATUS_LABELS[s.studentStatus]),
    esc(s.notes),
  ]);
  const csvContent =
    '\uFEFF' + [headers.map(esc).join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const suffix = yearLabel === 'ALL' ? 'semua-ta' : yearLabel.replace('/', '-');
  link.download = `santri-aktif-ummul-quro-${suffix}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function SantriOverviewView({
  students,
  activeYear,
  loading,
  canSeed,
  seeding,
  onSeedSample,
  onNavigateTab,
  onOpenNewStudent,
  onEditStudent,
}: SantriOverviewViewProps) {
  const activeLearning = students.filter((s) => s.studentStatus === 'aktif');
  const activeAll = countGender(activeLearning);
  const activeSmp = countGender(
    activeLearning.filter((s) => s.unitLevel === 'SMP IT')
  );
  const activeSma = countGender(
    activeLearning.filter((s) => s.unitLevel === 'SMA IT')
  );
  const tahfidzCount = activeLearning.filter((s) =>
    s.programTrack.toLowerCase().includes('tahfidz')
  ).length;
  const specialStudents = students.filter((s) => s.studentStatus !== 'aktif');

  const gradeRow = (grade: GradeLevel) => {
    const matches = activeLearning.filter((s) => s.gradeLevel === grade);
    return countGender(matches);
  };

  const statusCounts: Array<{
    key: StudentStatus;
    label: string;
    bg: string;
    text: string;
  }> = [
    {
      key: 'aktif',
      label: 'AKTIF BELAJAR',
      bg: 'bg-emerald-50',
      text: 'text-emerald-800',
    },
    {
      key: 'cuti_izin',
      label: 'IZIN / CUTI',
      bg: 'bg-amber-50',
      text: 'text-amber-800',
    },
    {
      key: 'mutasi_keluar',
      label: 'MUTASI / KELUAR',
      bg: 'bg-red-50',
      text: 'text-red-700',
    },
    {
      key: 'lulus',
      label: 'LULUS / ALUMNI',
      bg: 'bg-sky-50',
      text: 'text-sky-800',
    },
  ];

  // Top origin regions
  const regionMap = new Map<string, number>();
  for (const s of activeLearning) {
    const key = s.originRegion.trim() || 'Belum Diisi';
    regionMap.set(key, (regionMap.get(key) || 0) + 1);
  }
  const topRegions = Array.from(regionMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  return (
    <div className="space-y-5">
      {/* Empty State Banner */}
      {!loading && students.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">
              Belum Ada Data Santri Aktif untuk{' '}
              {activeYear === 'ALL' ? 'Semua TA' : `TA ${activeYear}`}
            </h2>
            <p className="text-sm text-slate-600 max-w-2xl">
              Tambahkan data santri SMP IT (Kelas 7–9) dan SMA IT (Kelas 10–12) Ummul Quro Tasikmalaya atau muat data contoh siap pakai.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {canSeed && (
              <button
                type="button"
                onClick={onSeedSample}
                disabled={seeding}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-sky-700 text-white text-sm font-semibold rounded-lg hover:bg-sky-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Database className="w-4 h-4" />
                <span>{seeding ? 'Memuat...' : 'Muat Data Contoh Santri'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenNewStudent('SMP IT')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-300 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Santri Baru</span>
            </button>
          </div>
        </div>
      )}

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 flex flex-col justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wide text-sky-800">
            Total Santri Aktif
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
              {activeAll.total}
            </div>
            <div className="text-xs font-mono font-semibold text-sky-900 tabular-nums">
              Ikhwan {activeAll.putra} · Akhwat {activeAll.putri}
            </div>
          </div>
          <div className="text-xs text-slate-600 tabular-nums">
            Total database tercatat: {students.length} santri
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('smp')}
          className="text-left bg-emerald-50 border border-emerald-200 hover:border-emerald-400 rounded-xl p-4 flex flex-col justify-between gap-2 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-emerald-800">
              Santri SMP IT (Kelas 7–9)
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-emerald-700" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-3xl font-bold text-emerald-800 font-mono tabular-nums">
              {activeSmp.total}
            </div>
            <div className="text-xs font-mono font-semibold text-emerald-900 tabular-nums">
              Ikhwan {activeSmp.putra} · Akhwat {activeSmp.putri}
            </div>
          </div>
          <div className="text-xs text-slate-600 tabular-nums">
            Porsi {formatPercent(activeSmp.total, activeAll.total)} dari total santri aktif
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('sma')}
          className="text-left bg-indigo-50 border border-indigo-200 hover:border-indigo-400 rounded-xl p-4 flex flex-col justify-between gap-2 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-indigo-800">
              Santri SMA IT (Kelas 10–12)
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-indigo-700" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-3xl font-bold text-indigo-800 font-mono tabular-nums">
              {activeSma.total}
            </div>
            <div className="text-xs font-mono font-semibold text-indigo-900 tabular-nums">
              Ikhwan {activeSma.putra} · Akhwat {activeSma.putri}
            </div>
          </div>
          <div className="text-xs text-slate-600 tabular-nums">
            Porsi {formatPercent(activeSma.total, activeAll.total)} dari total santri aktif
          </div>
        </button>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wide text-amber-800">
            Tahfidz & Status Khusus
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
              {tahfidzCount}
            </div>
            <div className="text-xs font-mono font-semibold text-amber-900 tabular-nums">
              Izin/Mutasi: {specialStudents.length}
            </div>
          </div>
          <div className="text-xs text-slate-600">
            Santri aktif program Tahfidz Takhasus
          </div>
        </div>
      </div>

      {/* Main Matrix: Rekap Santri Aktif per Tingkat & Gender */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                REKAP SANTRI AKTIF PER TINGKAT (KELAS 7 – 12) & GENDER
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Hanya menghitung santri berstatus Aktif Belajar di SMP IT & SMA IT Ummul Quro
              </p>
            </div>
            <button
              type="button"
              onClick={() => exportSantriCsv(students, activeYear)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-center border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-700">
                  <th className="py-2.5 px-3 text-left border-r border-slate-200">
                    TINGKAT / UNIT
                  </th>
                  <th className="py-2.5 px-3 border-r border-slate-200">
                    IKHWAN (PUTRA)
                  </th>
                  <th className="py-2.5 px-3 border-r border-slate-200">
                    AKHWAT (PUTRI)
                  </th>
                  <th className="py-2.5 px-3 border-r border-slate-200">
                    TOTAL
                  </th>
                  <th className="py-2.5 px-3">PERSENTASE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {SMP_GRADES.map((grade) => {
                  const row = gradeRow(grade);
                  return (
                    <tr key={grade} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 text-left font-semibold text-slate-800 bg-emerald-50/70 border-r border-slate-200">
                        {grade} · SMP IT
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-900 tabular-nums border-r border-slate-200">
                        {row.putra}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-900 tabular-nums border-r border-slate-200">
                        {row.putri}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-emerald-800 tabular-nums border-r border-slate-200">
                        {row.total}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-700 tabular-nums">
                        {formatPercent(row.total, activeAll.total)}
                      </td>
                    </tr>
                  );
                })}

                <tr className="bg-emerald-100/70 font-bold text-emerald-950">
                  <td className="py-2.5 px-3 text-left text-xs uppercase tracking-wide border-r border-slate-200">
                    SUBTOTAL SMP IT (7–9)
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums border-r border-slate-200">
                    {activeSmp.putra}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums border-r border-slate-200">
                    {activeSmp.putri}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums border-r border-slate-200">
                    {activeSmp.total}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums">
                    {formatPercent(activeSmp.total, activeAll.total)}
                  </td>
                </tr>

                {SMA_GRADES.map((grade) => {
                  const row = gradeRow(grade);
                  return (
                    <tr key={grade} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 text-left font-semibold text-slate-800 bg-indigo-50/70 border-r border-slate-200">
                        {grade} · SMA IT
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-900 tabular-nums border-r border-slate-200">
                        {row.putra}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-900 tabular-nums border-r border-slate-200">
                        {row.putri}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-indigo-800 tabular-nums border-r border-slate-200">
                        {row.total}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-700 tabular-nums">
                        {formatPercent(row.total, activeAll.total)}
                      </td>
                    </tr>
                  );
                })}

                <tr className="bg-indigo-100/70 font-bold text-indigo-950">
                  <td className="py-2.5 px-3 text-left text-xs uppercase tracking-wide border-r border-slate-200">
                    SUBTOTAL SMA IT (10–12)
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums border-r border-slate-200">
                    {activeSma.putra}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums border-r border-slate-200">
                    {activeSma.putri}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums border-r border-slate-200">
                    {activeSma.total}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums">
                    {formatPercent(activeSma.total, activeAll.total)}
                  </td>
                </tr>

                <tr className="bg-slate-900 text-white font-bold">
                  <td className="py-3 px-3 text-left text-xs uppercase tracking-wide border-r border-slate-700">
                    TOTAL SANTRI AKTIF
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums border-r border-slate-700">
                    {activeAll.putra}
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums border-r border-slate-700">
                    {activeAll.putri}
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums border-r border-slate-700">
                    {activeAll.total}
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums">100.0%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Side: Status Matrix & Program Track */}
        <div className="xl:col-span-5 space-y-5">
          {/* Status Summary Matrix */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              REKAP STATUS ADMINISTRASI SANTRI
            </h2>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-center border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-700">
                    <th className="py-2 px-3 text-left border-r border-slate-200">
                      STATUS
                    </th>
                    <th className="py-2 px-2.5 border-r border-slate-200">
                      SMP IT
                    </th>
                    <th className="py-2 px-2.5 border-r border-slate-200">
                      SMA IT
                    </th>
                    <th className="py-2 px-2.5">TOTAL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
                  {statusCounts.map((st) => {
                    const smp = students.filter(
                      (s) => s.studentStatus === st.key && s.unitLevel === 'SMP IT'
                    ).length;
                    const sma = students.filter(
                      (s) => s.studentStatus === st.key && s.unitLevel === 'SMA IT'
                    ).length;
                    return (
                      <tr key={st.key}>
                        <td
                          className={`py-2.5 px-3 text-left font-bold ${st.bg} ${st.text} border-r border-slate-200`}
                        >
                          {st.label}
                        </td>
                        <td className="py-2.5 px-2.5 font-mono font-bold text-slate-900 tabular-nums border-r border-slate-200">
                          {smp}
                        </td>
                        <td className="py-2.5 px-2.5 font-mono font-bold text-slate-900 tabular-nums border-r border-slate-200">
                          {sma}
                        </td>
                        <td className="py-2.5 px-2.5 font-mono font-bold text-slate-900 tabular-nums">
                          {smp + sma}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Program Pembinaan Distribution */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              SEBARAN PROGRAM PEMBINAAN (AKTIF)
            </h2>
            <div className="space-y-3">
              {PROGRAM_TRACK_OPTIONS.map((track) => {
                const count = activeLearning.filter(
                  (s) => s.programTrack === track
                ).length;
                const pct =
                  activeAll.total > 0
                    ? Math.round((count / activeAll.total) * 100)
                    : 0;
                return (
                  <div key={track} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">
                        {track}
                      </span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-sky-700 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Top Origin Regions & Special Status Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              SEBARAN DAERAH ASAL SANTRI AKTIF
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('all')}
              className="text-xs font-semibold text-sky-700 hover:text-sky-800 cursor-pointer"
            >
              Lihat Semua →
            </button>
          </div>
          {topRegions.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada data daerah asal.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {topRegions.map(([region, count]) => (
                <div
                  key={region}
                  className="py-2 flex items-center justify-between text-sm"
                >
                  <span className="text-slate-700 font-medium">{region}</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {count} santri
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              CATATAN SANTRI IZIN / CUTI / MUTASI
            </h2>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {specialStudents.length} santri
            </span>
          </div>
          {specialStudents.length === 0 ? (
            <p className="text-xs text-slate-500">
              Seluruh santri saat ini berstatus Aktif Belajar.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {specialStudents.slice(0, 5).map((st) => (
                <div
                  key={st.id}
                  className="py-2.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onEditStudent(st)}
                      className="text-sm font-semibold text-slate-900 hover:text-sky-700 text-left cursor-pointer truncate block"
                    >
                      {st.fullName}
                    </button>
                    <div className="text-xs text-slate-500">
                      {st.unitLevel} · {st.gradeLevel} ({st.className})
                    </div>
                    {st.notes && (
                      <div className="text-xs text-amber-800 mt-0.5 line-clamp-2">
                        {st.notes}
                      </div>
                    )}
                  </div>
                  <span
                    className={`shrink-0 text-xs font-semibold ${
                      st.studentStatus === 'cuti_izin'
                        ? 'text-amber-700'
                        : st.studentStatus === 'mutasi_keluar'
                          ? 'text-red-700'
                          : 'text-sky-700'
                    }`}
                  >
                    {STUDENT_STATUS_LABELS[st.studentStatus]}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
