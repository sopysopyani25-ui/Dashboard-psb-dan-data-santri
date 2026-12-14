import { useMemo, useState } from 'react';
import { ArrowRight, Award, Download, Plus, RefreshCw } from 'lucide-react';
import {
  getPairedPsbYear,
  shiftAcademicYear,
} from '../services/academicYearService';
import {
  ActiveStudent,
  estimateSiblingPsbProjection,
  formatSiblingGenderLabel,
  GradeLevel,
  normalizeSiblingGender,
  SantriActiveTab,
  SIBLING_FOLLOWUP_LABELS,
  SMA_GRADES,
  SMP_GRADES,
} from '../types/santri';

interface SantriOverviewViewProps {
  students: ActiveStudent[];
  alumniCount?: number;
  activeYear: string;
  psbYear?: string;
  loading: boolean;
  onNavigateTab: (tab: SantriActiveTab) => void;
  onOpenNewStudent: (unitLevel?: 'SMP IT' | 'SMA IT') => void;
  onOpenPromotion?: () => void;
  onOpenAlumniPortal?: () => void;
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
    'Sekolah Asal',
    'Alamat Sekolah Asal',
    'Daerah Asal',
    'Nama Wali',
    'Profesi / Pekerjaan Orang Tua',
    'No HP Wali',
    'Status Saudara Kandung PSB',
    'Nama Saudara Kandung',
    'Gender Saudara (L/P)',
    'Tahun Lahir Saudara',
    'Siap PSB SMP',
    'Siap PSB SMA',
    'Catatan / Kelas Saudara',
    'Target TA PSB Saudara',
    'Catatan Follow Up Saudara',
  ];
  const esc = (val: string) => `"${(val || '').replace(/"/g, '""')}"`;
  const rows = students.map((s) => {
    const proj = estimateSiblingPsbProjection(s.siblingBirthYear);
    return [
      esc(s.academicYear),
      esc(s.nis),
      esc(s.fullName),
      esc(s.gender),
      esc(s.unitLevel),
      esc(s.gradeLevel),
      esc(s.className),
      esc(s.dormitoryRoom),
      esc(s.originSchool),
      esc(s.originSchoolAddress),
      esc(s.originRegion),
      esc(s.guardianName),
      esc(s.parentOccupation),
      esc(s.guardianPhone),
      esc(SIBLING_FOLLOWUP_LABELS[s.siblingFollowUpStatus || 'tidak_ada']),
      esc(s.siblingName),
      esc(normalizeSiblingGender(s.siblingGender)),
      esc(s.siblingBirthYear || ''),
      esc(proj ? `TA ${proj.smpTargetTa}` : ''),
      esc(proj ? `TA ${proj.smaTargetTa}` : ''),
      esc(s.siblingEducationLevel),
      esc(s.siblingTargetYear || proj?.defaultTargetYear || ''),
      esc(s.siblingNotes),
    ];
  });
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
  alumniCount = 0,
  activeYear,
  psbYear,
  loading,
  onNavigateTab,
  onOpenNewStudent,
  onOpenPromotion,
  onOpenAlumniPortal,
}: SantriOverviewViewProps) {
  const [siblingTargetFilter, setSiblingTargetFilter] = useState<string>('ALL');
  const activeAll = countGender(students);
  const activeSmp = countGender(
    students.filter((s) => s.unitLevel === 'SMP IT')
  );
  const activeSma = countGender(
    students.filter((s) => s.unitLevel === 'SMA IT')
  );

  const gradeRow = (grade: GradeLevel) => {
    const matches = students.filter((s) => s.gradeLevel === grade);
    return countGender(matches);
  };

  // Aggregate Sekolah Asal + Alamat Sekolah
  const schoolMap = new Map<
    string,
    {
      name: string;
      address: string;
      putra: number;
      putri: number;
      total: number;
    }
  >();
  for (const s of students) {
    const name = s.originSchool.trim() || 'Belum Diisi';
    const key = name.toLowerCase();
    const current = schoolMap.get(key) || {
      name,
      address: s.originSchoolAddress.trim() || '-',
      putra: 0,
      putri: 0,
      total: 0,
    };
    if (
      current.address === '-' &&
      s.originSchoolAddress.trim() &&
      s.originSchoolAddress.trim() !== '-'
    ) {
      current.address = s.originSchoolAddress.trim();
    }
    if (s.gender === 'Putra') current.putra += 1;
    else current.putri += 1;
    current.total += 1;
    schoolMap.set(key, current);
  }
  const schoolStats = Array.from(schoolMap.values()).sort(
    (a, b) => b.total - a.total || a.name.localeCompare(b.name)
  );

  // Aggregate Profesi / Pekerjaan Orang Tua
  const occupationMap = new Map<
    string,
    { occupation: string; smp: number; sma: number; total: number }
  >();
  for (const s of students) {
    const occ = s.parentOccupation.trim() || 'Lainnya';
    const current = occupationMap.get(occ) || {
      occupation: occ,
      smp: 0,
      sma: 0,
      total: 0,
    };
    if (s.unitLevel === 'SMP IT') current.smp += 1;
    else current.sma += 1;
    current.total += 1;
    occupationMap.set(occ, current);
  }
  const occupationStats = Array.from(occupationMap.values()).sort(
    (a, b) => b.total - a.total || a.occupation.localeCompare(b.occupation)
  );

  // Top origin regions
  const regionMap = new Map<string, number>();
  for (const s of students) {
    const key = s.originRegion.trim() || 'Belum Diisi';
    regionMap.set(key, (regionMap.get(key) || 0) + 1);
  }
  const topRegions = Array.from(regionMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  const topOccupation = occupationStats[0];

  const siblingProspects = students.filter(
    (s) => s.siblingFollowUpStatus && s.siblingFollowUpStatus !== 'tidak_ada'
  );
  const siblingTargetTaOptions = useMemo(() => {
    const years = new Set<string>();
    for (const s of siblingProspects) {
      const proj = estimateSiblingPsbProjection(s.siblingBirthYear);
      if (proj) {
        years.add(proj.smpTargetTa);
        years.add(proj.smaTargetTa);
      } else if (s.siblingTargetYear.trim()) {
        years.add(s.siblingTargetYear.trim());
      }
    }
    return Array.from(years).sort((a, b) => a.localeCompare(b));
  }, [siblingProspects]);

  const filteredSiblingProspects = useMemo(() => {
    if (siblingTargetFilter === 'ALL') return siblingProspects;
    return siblingProspects.filter((s) => {
      const proj = estimateSiblingPsbProjection(s.siblingBirthYear);
      if (
        proj &&
        (proj.smpTargetTa === siblingTargetFilter ||
          proj.smaTargetTa === siblingTargetFilter)
      ) {
        return true;
      }
      return s.siblingTargetYear.trim() === siblingTargetFilter;
    });
  }, [siblingProspects, siblingTargetFilter]);

  const siblingNeedFollowUp = siblingProspects.filter(
    (s) => s.siblingFollowUpStatus === 'potensial_psb'
  ).length;
  const siblingFollowedUp = siblingProspects.filter(
    (s) => s.siblingFollowUpStatus === 'sudah_difollow_up'
  ).length;
  const siblingRegistered = siblingProspects.filter(
    (s) => s.siblingFollowUpStatus === 'sudah_daftar'
  ).length;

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
              Tambahkan data santri SMP IT (Kelas 7–9) dan SMA IT (Kelas 10–12) Ummul Quro Tasikmalaya atau jalankan proses Naik Kelas & Impor PSB Diterima.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenPromotion && (
              <button
                type="button"
                onClick={onOpenPromotion}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-teal-700 text-white text-sm font-semibold rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Naik Kelas / Impor PSB Diterima</span>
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

      {/* Year Pairing & Promotion Quick Action Strip */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-600 leading-relaxed">
          <span className="font-bold text-slate-900">
            TA Santri Aktif:{' '}
            {activeYear === 'ALL' ? 'Semua TA' : activeYear}
          </span>
          {(() => {
            if (activeYear === 'ALL') {
              return (
                <span>
                  {' '}
                  — menampilkan gabungan santri aktif dari seluruh Tahun Ajaran.
                </span>
              );
            }
            const pairedPsb = getPairedPsbYear(activeYear);
            if (pairedPsb) {
              return (
                <span>
                  {' '}
                  (mulai 2026/2027 beriringan +1 TA dengan PSB TA{' '}
                  <span className="font-mono font-semibold text-teal-800">
                    {pairedPsb}
                  </span>
                  ). Saat naik kelas ke{' '}
                  <span className="font-mono font-semibold text-slate-800">
                    {shiftAcademicYear(activeYear, 1)}
                  </span>
                  , pendaftar PSB {pairedPsb} berstatus Diterima otomatis masuk Kelas 7 &amp; 10.
                </span>
              );
            }
            return (
              <span>
                {' '}
                — <span className="font-semibold text-slate-800">Mode Basis Data / Arsip</span> (berdiri sendiri, tidak terpengaruh oleh pengisian PSB TA 2025/2026 maupun 2026/2027).
              </span>
            );
          })()}
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenAlumniPortal && (
            <button
              type="button"
              onClick={onOpenAlumniPortal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold rounded-lg hover:bg-amber-100 transition-colors cursor-pointer"
            >
              <Award className="w-3.5 h-3.5 text-amber-700" />
              <span>Buka Data Alumni ({alumniCount})</span>
            </button>
          )}
          {onOpenPromotion && (
            <button
              type="button"
              onClick={onOpenPromotion}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky-700 text-white text-xs font-semibold rounded-lg hover:bg-sky-800 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Naik Kelas & Impor PSB</span>
            </button>
          )}
        </div>
      </div>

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
            SMP IT & SMA IT Ummul Quro Tasikmalaya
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
            Sekolah Asal & Profesi Wali
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
              {schoolStats.length}
            </div>
            <div className="text-xs font-mono font-semibold text-amber-900 tabular-nums">
              {occupationStats.length} profesi
            </div>
          </div>
          <div className="text-xs text-slate-600 truncate">
            {topOccupation
              ? `Terbanyak: ${topOccupation.occupation}`
              : 'Belum ada data profesi wali'}
          </div>
        </div>
      </div>

      {/* Main Matrix: Rekap Santri Aktif per Tingkat & Gender + Profesi Orang Tua */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                REKAP SANTRI AKTIF PER TINGKAT (KELAS 7 – 12) & GENDER
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Jumlah santri aktif per tingkatan kelas SMP IT & SMA IT Ummul Quro Tasikmalaya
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
            <table className="w-full text-center border-separate border-spacing-0">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-700">
                  <th className="sticky left-0 z-20 bg-slate-50 py-2.5 px-3 text-left border-b border-r border-slate-200 min-w-[140px] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                    TINGKAT / UNIT
                  </th>
                  <th className="py-2.5 px-3 border-b border-r border-slate-200">
                    IKHWAN (PUTRA)
                  </th>
                  <th className="py-2.5 px-3 border-b border-r border-slate-200">
                    AKHWAT (PUTRI)
                  </th>
                  <th className="py-2.5 px-3 border-b border-r border-slate-200">
                    TOTAL
                  </th>
                  <th className="py-2.5 px-3 border-b border-slate-200">PERSENTASE</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {SMP_GRADES.map((grade) => {
                  const row = gradeRow(grade);
                  return (
                    <tr key={grade} className="hover:bg-slate-50/70">
                      <td className="sticky left-0 z-10 py-2.5 px-3 text-left font-semibold text-slate-800 bg-emerald-50 border-b border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                        {grade} · SMP IT
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-900 tabular-nums border-b border-r border-slate-200">
                        {row.putra}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-900 tabular-nums border-b border-r border-slate-200">
                        {row.putri}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-emerald-800 tabular-nums border-b border-r border-slate-200">
                        {row.total}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-700 tabular-nums border-b border-slate-200">
                        {formatPercent(row.total, activeAll.total)}
                      </td>
                    </tr>
                  );
                })}

                <tr className="bg-emerald-100/70 font-bold text-emerald-950">
                  <td className="sticky left-0 z-10 bg-emerald-100 py-2.5 px-3 text-left text-xs uppercase tracking-wide border-b border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                    SUBTOTAL SMP IT (7–9)
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums border-b border-r border-slate-200">
                    {activeSmp.putra}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums border-b border-r border-slate-200">
                    {activeSmp.putri}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums border-b border-r border-slate-200">
                    {activeSmp.total}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums border-b border-slate-200">
                    {formatPercent(activeSmp.total, activeAll.total)}
                  </td>
                </tr>

                {SMA_GRADES.map((grade) => {
                  const row = gradeRow(grade);
                  return (
                    <tr key={grade} className="hover:bg-slate-50/70">
                      <td className="sticky left-0 z-10 py-2.5 px-3 text-left font-semibold text-slate-800 bg-indigo-50 border-b border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                        {grade} · SMA IT
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-900 tabular-nums border-b border-r border-slate-200">
                        {row.putra}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-900 tabular-nums border-b border-r border-slate-200">
                        {row.putri}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-indigo-800 tabular-nums border-b border-r border-slate-200">
                        {row.total}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-700 tabular-nums border-b border-slate-200">
                        {formatPercent(row.total, activeAll.total)}
                      </td>
                    </tr>
                  );
                })}

                <tr className="bg-indigo-100/70 font-bold text-indigo-950">
                  <td className="sticky left-0 z-10 bg-indigo-100 py-2.5 px-3 text-left text-xs uppercase tracking-wide border-b border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                    SUBTOTAL SMA IT (10–12)
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums border-b border-r border-slate-200">
                    {activeSma.putra}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums border-b border-r border-slate-200">
                    {activeSma.putri}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums border-b border-r border-slate-200">
                    {activeSma.total}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums border-b border-slate-200">
                    {formatPercent(activeSma.total, activeAll.total)}
                  </td>
                </tr>

                <tr className="bg-slate-900 text-white font-bold">
                  <td className="sticky left-0 z-10 bg-slate-900 py-3 px-3 text-left text-xs uppercase tracking-wide border-r border-slate-700 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.35)]">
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

        {/* Right Side: Sebaran Profesi / Pekerjaan Orang Tua */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                SEBARAN PROFESI / PEKERJAAN ORANG TUA
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Rincian latar belakang pekerjaan wali santri SMP IT & SMA IT
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('all')}
              className="text-xs font-semibold text-sky-700 hover:text-sky-800 cursor-pointer shrink-0"
            >
              Detail →
            </button>
          </div>

          {occupationStats.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              Belum ada data profesi pekerjaan orang tua.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-center border-separate border-spacing-0">
                  <thead>
                    <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-700">
                      <th className="sticky left-0 z-20 bg-slate-50 py-2 px-3 text-left border-b border-r border-slate-200 min-w-[140px] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                        PROFESI ORANG TUA
                      </th>
                      <th className="py-2 px-2.5 border-b border-r border-slate-200">
                        SMP
                      </th>
                      <th className="py-2 px-2.5 border-b border-r border-slate-200">
                        SMA
                      </th>
                      <th className="py-2 px-2.5 border-b border-r border-slate-200">
                        TOTAL
                      </th>
                      <th className="py-2 px-2.5 border-b border-slate-200">%</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs sm:text-sm">
                    {occupationStats.map((row, idx) => {
                      const isLast = idx === occupationStats.length - 1;
                      const rowBorder = isLast ? '' : 'border-b ';
                      return (
                        <tr key={row.occupation} className="hover:bg-slate-50/70">
                          <td
                            className={`sticky left-0 z-10 py-2.5 px-3 text-left font-semibold text-slate-800 bg-sky-50 ${rowBorder}border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]`}
                          >
                            {row.occupation}
                          </td>
                          <td
                            className={`py-2.5 px-2.5 font-mono font-bold text-slate-800 tabular-nums ${rowBorder}border-r border-slate-200`}
                          >
                            {row.smp}
                          </td>
                          <td
                            className={`py-2.5 px-2.5 font-mono font-bold text-slate-800 tabular-nums ${rowBorder}border-r border-slate-200`}
                          >
                            {row.sma}
                          </td>
                          <td
                            className={`py-2.5 px-2.5 font-mono font-bold text-sky-800 tabular-nums ${rowBorder}border-r border-slate-200`}
                          >
                            {row.total}
                          </td>
                          <td
                            className={`py-2.5 px-2.5 font-mono text-slate-600 tabular-nums ${isLast ? '' : 'border-b border-slate-200'}`}
                          >
                            {formatPercent(row.total, activeAll.total)}
                          </td>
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

      {/* Bottom Row: Sebaran Sekolah Asal & Alamat Sekolah + Sebaran Daerah Asal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                SEBARAN SEKOLAH ASAL & ALAMAT SEKOLAH SANTRI
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftar sekolah asal beserta alamat sekolah dan jumlah santri aktif
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('all')}
              className="text-xs font-semibold text-sky-700 hover:text-sky-800 cursor-pointer shrink-0"
            >
              Lihat Semua →
            </button>
          </div>

          {schoolStats.length === 0 ? (
            <p className="text-xs text-slate-500">
              Belum ada data sekolah asal santri.
            </p>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-700">
                    <th className="py-2 px-3 border-r border-slate-200">
                      SEKOLAH ASAL & ALAMAT
                    </th>
                    <th className="py-2 px-2.5 text-center border-r border-slate-200">
                      IKHWAN
                    </th>
                    <th className="py-2 px-2.5 text-center border-r border-slate-200">
                      AKHWAT
                    </th>
                    <th className="py-2 px-2.5 text-center">JUMLAH</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
                  {schoolStats.slice(0, 8).map((sc) => (
                    <tr key={sc.name} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 border-r border-slate-200">
                        <div className="font-semibold text-slate-900">
                          {sc.name}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {sc.address}
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-mono font-bold text-slate-800 tabular-nums border-r border-slate-200">
                        {sc.putra}
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-mono font-bold text-slate-800 tabular-nums border-r border-slate-200">
                        {sc.putri}
                      </td>
                      <td className="py-2.5 px-2.5 text-center font-mono font-bold text-sky-800 tabular-nums">
                        {sc.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              SEBARAN DAERAH ASAL / DOMISILI SANTRI
            </h2>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {regionMap.size} wilayah
            </span>
          </div>
          {topRegions.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada data daerah asal.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {topRegions.map(([region, count]) => (
                <div
                  key={region}
                  className="py-2.5 flex items-center justify-between text-sm"
                >
                  <span className="text-slate-700 font-medium">{region}</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {count} santri ({formatPercent(count, activeAll.total)})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Data Saudara Kandung Santri (Prospek Follow Up PSB Tahun Ke Depan) */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              DATA SAUDARA KANDUNG SANTRI (PROSPEK FOLLOW UP PSB TAHUN KE DEPAN)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Daftar adik / saudara kandung santri aktif untuk ditindaklanjuti panitia PSB periode berikutnya
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {siblingTargetTaOptions.length > 0 && (
              <select
                aria-label="Filter Target TA PSB Saudara Kandung"
                value={siblingTargetFilter}
                onChange={(e) => setSiblingTargetFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-mono font-semibold bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-sky-700 cursor-pointer"
              >
                <option value="ALL">Semua Target TA ({siblingProspects.length})</option>
                {siblingTargetTaOptions.map((ta) => (
                  <option key={ta} value={ta}>
                    Target TA {ta}
                  </option>
                ))}
              </select>
            )}
            <div className="inline-flex items-center gap-2 text-xs font-mono tabular-nums bg-slate-100 border border-slate-200 rounded-lg px-3 py-1.5">
              <span className="text-amber-800 font-bold">
                Perlu Follow Up: {siblingNeedFollowUp}
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-sky-800 font-bold">
                Sudah Follow Up: {siblingFollowedUp}
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-emerald-800 font-bold">
                Sudah Daftar: {siblingRegistered}
              </span>
            </div>
            {filteredSiblingProspects.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  exportSantriCsv(filteredSiblingProspects, activeYear)
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Prospek ({filteredSiblingProspects.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab('all')}
              className="text-xs font-semibold text-sky-700 hover:text-sky-800 cursor-pointer"
            >
              Kelola di Data Santri →
            </button>
          </div>
        </div>

        {siblingProspects.length === 0 ? (
          <div className="p-6 bg-slate-50 border border-slate-200 rounded-lg text-center space-y-1">
            <div className="text-xs font-semibold text-slate-700">
              Belum ada data saudara kandung yang dicatat untuk follow up PSB.
            </div>
            <p className="text-xs text-slate-500">
              Isi bagian <span className="font-semibold">Data Saudara Kandung</span> saat menambah atau mengedit data santri agar otomatis masuk daftar prospek PSB di sini.
            </p>
          </div>
        ) : filteredSiblingProspects.length === 0 ? (
          <div className="p-6 bg-slate-50 border border-slate-200 rounded-lg text-center space-y-1">
            <div className="text-xs font-semibold text-slate-700">
              Tidak ada saudara kandung yang ditargetkan untuk TA {siblingTargetFilter}.
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-separate border-spacing-0 text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-700">
                  <th className="sticky left-0 z-20 bg-slate-50 py-2.5 px-3 border-b border-r border-slate-200 min-w-[155px] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                    SANTRI AKTIF
                  </th>
                  <th className="py-2.5 px-3 border-b border-r border-slate-200">
                    SAUDARA KANDUNG (L/P &amp; LAHIR)
                  </th>
                  <th className="py-2.5 px-3 border-b border-r border-slate-200">
                    PERKIRAAN SD / CATATAN KELAS
                  </th>
                  <th className="py-2.5 px-3 border-b border-r border-slate-200">
                    ESTIMASI TARGET TA PSB
                  </th>
                  <th className="py-2.5 px-3 border-b border-r border-slate-200">
                    WALI & NO. WA
                  </th>
                  <th className="py-2.5 px-3 border-b border-slate-200">
                    STATUS & CATATAN FOLLOW UP
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredSiblingProspects.map((s, idx) => {
                  const isLast = idx === filteredSiblingProspects.length - 1;
                  const b = isLast ? '' : 'border-b ';
                  const proj = estimateSiblingPsbProjection(s.siblingBirthYear);
                  const genderLabel = formatSiblingGenderLabel(s.siblingGender);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 align-top">
                      <td
                        className={`sticky left-0 z-10 bg-white py-2.5 px-3 ${b}border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]`}
                      >
                        <div className="font-semibold text-slate-900">
                          {s.fullName}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {s.unitLevel} · {s.className}
                        </div>
                      </td>
                      <td
                        className={`py-2.5 px-3 ${b}border-r border-slate-200`}
                      >
                        <div className="font-semibold text-slate-900 flex flex-wrap items-center gap-1.5">
                          <span>{s.siblingName}</span>
                          {s.siblingGender && (
                            <span
                              title={genderLabel}
                              className="inline-block px-1.5 py-0.5 text-[10.5px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200 rounded"
                            >
                              {s.siblingGender}
                            </span>
                          )}
                        </div>
                        {s.siblingBirthYear && (
                          <div className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums">
                            Lahir {s.siblingBirthYear}
                          </div>
                        )}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-slate-700 ${b}border-r border-slate-200`}
                      >
                        {proj?.isBelowSmpAge && proj.estimatedSdGradeLabel ? (
                          <div className="text-xs font-medium text-amber-800">
                            {proj.estimatedSdGradeLabel}
                          </div>
                        ) : null}
                        <div className="text-xs text-slate-600 mt-0.5">
                          {s.siblingEducationLevel ||
                            (proj?.estimatedSdGradeLabel ? '' : '-')}
                        </div>
                      </td>
                      <td
                        className={`py-2.5 px-3 ${b}border-r border-slate-200 whitespace-nowrap`}
                      >
                        {proj ? (
                          <div className="flex flex-col gap-1">
                            <span className="inline-block w-fit px-2 py-0.5 text-[11px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded tabular-nums">
                              {proj.smpBadgeLabel}
                            </span>
                            <span className="inline-block w-fit px-2 py-0.5 text-[11px] font-mono font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 rounded tabular-nums">
                              {proj.smaBadgeLabel}
                            </span>
                          </div>
                        ) : (
                          <span className="font-mono font-semibold text-sky-800">
                            {s.siblingTargetYear || '-'}
                          </span>
                        )}
                      </td>
                      <td
                        className={`py-2.5 px-3 ${b}border-r border-slate-200`}
                      >
                        <div className="font-medium text-slate-800">
                          {s.guardianName}
                        </div>
                        <div className="font-mono text-xs text-slate-500 mt-0.5 tabular-nums">
                          {s.guardianPhone}
                        </div>
                      </td>
                      <td
                        className={`py-2.5 px-3 ${isLast ? '' : 'border-b border-slate-200'} max-w-[260px]`}
                      >
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] font-bold rounded ${
                            s.siblingFollowUpStatus === 'potensial_psb'
                              ? 'bg-amber-100 text-amber-900'
                              : s.siblingFollowUpStatus === 'sudah_difollow_up'
                                ? 'bg-sky-100 text-sky-900'
                                : 'bg-emerald-100 text-emerald-900'
                          }`}
                        >
                          {SIBLING_FOLLOWUP_LABELS[s.siblingFollowUpStatus]}
                        </span>
                        {s.siblingNotes && (
                          <div className="text-xs text-slate-600 mt-1 leading-snug">
                            {s.siblingNotes}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
