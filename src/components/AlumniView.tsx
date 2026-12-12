import { useMemo, useState } from 'react';
import {
  Award,
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Gender, TargetLevel } from '../types/psb';
import { Alumni, AlumniTab } from '../types/santri';

interface AlumniViewProps {
  alumni: Alumni[];
  activeTab?: AlumniTab;
  onAddNew: () => void;
  onEdit: (item: Alumni) => void;
  onDelete: (item: Alumni) => void;
}

function exportAlumniCsv(items: Alumni[]) {
  const headers = [
    'Tahun Lulus',
    'TA Terakhir',
    'NIS',
    'Nama Lengkap',
    'Gender',
    'Unit Kelulusan',
    'Kelas Terakhir',
    'Daerah Asal',
    'Nama Wali',
    'No WA Wali/Alumni',
    'Kelanjutan Studi / Aktivitas',
    'Catatan',
  ];
  const esc = (val: string) => `"${(val || '').replace(/"/g, '""')}"`;
  const rows = items.map((a) => [
    esc(a.graduationYear),
    esc(a.lastAcademicYear),
    esc(a.nis),
    esc(a.fullName),
    esc(a.gender),
    esc(a.unitLevel),
    esc(a.lastClassName),
    esc(a.originRegion),
    esc(a.guardianName),
    esc(a.guardianPhone),
    esc(a.nextDestination),
    esc(a.notes),
  ]);
  const csv =
    '\uFEFF' + [headers.map(esc).join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `data-alumni-ummul-quro-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function AlumniView({
  alumni,
  activeTab = 'all',
  onAddNew,
  onEdit,
  onDelete,
}: AlumniViewProps) {
  const [search, setSearch] = useState('');
  const [taFilter, setTaFilter] = useState<string>('ALL');
  const [yearFilter, setYearFilter] = useState<string>('ALL');
  const [unitFilter, setUnitFilter] = useState<'ALL' | TargetLevel>('ALL');
  const [genderFilter, setGenderFilter] = useState<'ALL' | Gender>('ALL');

  const academicYears = useMemo(() => {
    return Array.from(
      new Set(alumni.map((a) => a.lastAcademicYear).filter(Boolean))
    ).sort((a, b) => b.localeCompare(a));
  }, [alumni]);

  const graduationYears = useMemo(() => {
    return Array.from(
      new Set(alumni.map((a) => a.graduationYear).filter(Boolean))
    ).sort((a, b) => b.localeCompare(a));
  }, [alumni]);

  const effectiveUnitFilter: 'ALL' | TargetLevel =
    activeTab === 'sma'
      ? 'SMA IT'
      : activeTab === 'smp'
        ? 'SMP IT'
        : unitFilter;

  const filtered = useMemo(() => {
    return alumni.filter((a) => {
      if (taFilter !== 'ALL' && a.lastAcademicYear !== taFilter) return false;
      if (yearFilter !== 'ALL' && a.graduationYear !== yearFilter) return false;
      if (effectiveUnitFilter !== 'ALL' && a.unitLevel !== effectiveUnitFilter)
        return false;
      if (genderFilter !== 'ALL' && a.gender !== genderFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = [
          a.nis,
          a.fullName,
          a.lastClassName,
          a.originRegion,
          a.guardianName,
          a.guardianPhone,
          a.nextDestination,
          a.notes,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [alumni, taFilter, yearFilter, effectiveUnitFilter, genderFilter, search]);

  const smaCount = alumni.filter((a) => a.unitLevel === 'SMA IT').length;
  const smpCount = alumni.filter((a) => a.unitLevel === 'SMP IT').length;

  const headingTitle =
    activeTab === 'sma'
      ? 'Data Alumni SMA IT Ummul Quro Tasikmalaya'
      : activeTab === 'smp'
        ? 'Data Lulusan SMP IT Ummul Quro Tasikmalaya'
        : 'Arsip Alumni SMA IT & Lulusan SMP IT Ummul Quro Tasikmalaya';

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-600" />
            <h2 className="text-base font-bold text-slate-900">
              {headingTitle}
            </h2>
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            Total {alumni.length} alumni terdata · Alumni SMA IT (Kelas 12): {smaCount} · Lulusan SMP IT: {smpCount}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportAlumniCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV ({filtered.length})</span>
          </button>
          <button
            type="button"
            onClick={onAddNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 text-white text-xs font-semibold rounded-lg hover:bg-amber-700 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Alumni</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari NIS, nama alumni, kelas terakhir, daerah asal, kelanjutan studi..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-600"
          />
        </div>

        <select
          aria-label="Filter Tahun Ajaran Terakhir"
          value={taFilter}
          onChange={(e) => setTaFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-amber-600"
        >
          <option value="ALL">Semua TA</option>
          {academicYears.map((yr) => (
            <option key={yr} value={yr}>
              TA {yr}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter Tahun Lulus"
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-amber-600"
        >
          <option value="ALL">Semua Angkatan</option>
          {graduationYears.map((yr) => (
            <option key={yr} value={yr}>
              Angkatan {yr}
            </option>
          ))}
        </select>

        {activeTab === 'all' && (
          <select
            aria-label="Filter Unit Alumni"
            value={unitFilter}
            onChange={(e) =>
              setUnitFilter(e.target.value as 'ALL' | TargetLevel)
            }
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-amber-600"
          >
            <option value="ALL">Semua Unit</option>
            <option value="SMA IT">Alumni SMA IT (Kelas 12)</option>
            <option value="SMP IT">Lulusan SMP IT (Kelas 9)</option>
          </select>
        )}

        <select
          aria-label="Filter Gender Alumni"
          value={genderFilter}
          onChange={(e) => setGenderFilter(e.target.value as 'ALL' | Gender)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-amber-600"
        >
          <option value="ALL">Semua Gender</option>
          <option value="Putra">Ikhwan (Putra)</option>
          <option value="Putri">Akhwat (Putri)</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="py-3 px-4">Angkatan & NIS</th>
                <th className="py-3 px-4">Nama Alumni & Gender</th>
                <th className="py-3 px-4">Unit & Kelas Terakhir</th>
                <th className="py-3 px-4">Daerah Asal</th>
                <th className="py-3 px-4">Wali & Kontak</th>
                <th className="py-3 px-4">Kelanjutan / Catatan</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    {alumni.length === 0
                      ? 'Belum ada data alumni. Gunakan tombol "Naik Kelas & Impor PSB" di menu Santri Aktif saat pergantian tahun ajaran, atau tambahkan manual.'
                      : 'Tidak ada data alumni yang cocok dengan filter saat ini.'}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-block px-2 py-0.5 text-[11px] font-mono font-bold bg-amber-100 text-amber-900 rounded">
                        Lulus {item.graduationYear}
                      </span>
                      <div className="font-mono text-xs font-semibold text-slate-800 mt-1">
                        {item.nis}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        TA {item.lastAcademicYear}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">
                        {item.fullName}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {item.gender === 'Putra'
                          ? 'Ikhwan (Putra)'
                          : 'Akhwat (Putri)'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 text-[11px] font-bold rounded ${
                          item.unitLevel === 'SMA IT'
                            ? 'bg-indigo-100 text-indigo-900'
                            : 'bg-emerald-100 text-emerald-900'
                        }`}
                      >
                        {item.unitLevel}
                      </span>
                      <div className="text-xs text-slate-700 font-medium mt-1">
                        {item.lastClassName}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-700">
                      {item.originRegion}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">
                        {item.guardianName}
                      </div>
                      <div className="font-mono text-xs text-slate-500 mt-0.5 tabular-nums">
                        {item.guardianPhone}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 max-w-[240px]">
                      <div className="text-xs font-medium text-slate-800">
                        {item.nextDestination || '-'}
                      </div>
                      {item.notes && (
                        <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                          {item.notes}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(item)}
                          title="Edit data alumni"
                          className="p-1.5 text-slate-600 hover:text-sky-700 hover:bg-sky-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(item)}
                          title="Hapus data alumni"
                          className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
