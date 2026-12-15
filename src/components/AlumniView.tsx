import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CalendarRange,
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Gender, TargetLevel } from '../types/psb';
import { Alumni, AlumniActiveTab } from '../types/santri';

interface AlumniViewProps {
  mode?: AlumniActiveTab;
  alumni: Alumni[];
  onAddNew: () => void;
  onEdit: (item: Alumni) => void;
  onDelete: (item: Alumni) => void;
  readOnly?: boolean;
}

function exportAlumniCsv(items: Alumni[], mode: AlumniActiveTab) {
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
  const prefix =
    mode === 'sma'
      ? 'alumni-sma-it'
      : mode === 'smp'
        ? 'lulusan-smp-it'
        : 'data-alumni-ummul-quro';
  link.download = `${prefix}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function AlumniView({
  mode = 'all',
  alumni,
  onAddNew,
  onEdit,
  onDelete,
  readOnly = false,
}: AlumniViewProps) {
  const [search, setSearch] = useState('');
  const [taFilter, setTaFilter] = useState<string>('ALL');
  const [yearFilter, setYearFilter] = useState<string>('ALL');
  const [unitFilter, setUnitFilter] = useState<'ALL' | TargetLevel>('ALL');
  const [genderFilter, setGenderFilter] = useState<'ALL' | Gender>('ALL');

  useEffect(() => {
    setTaFilter('ALL');
    setYearFilter('ALL');
    setUnitFilter('ALL');
  }, [mode]);

  const baseList = useMemo(() => {
    if (mode === 'sma') return alumni.filter((a) => a.unitLevel === 'SMA IT');
    if (mode === 'smp') return alumni.filter((a) => a.unitLevel === 'SMP IT');
    return alumni;
  }, [alumni, mode]);

  const academicYears = useMemo(() => {
    return Array.from(
      new Set(baseList.map((a) => a.lastAcademicYear).filter(Boolean))
    ).sort((a, b) => b.localeCompare(a));
  }, [baseList]);

  const graduationYears = useMemo(() => {
    return Array.from(
      new Set(baseList.map((a) => a.graduationYear).filter(Boolean))
    ).sort((a, b) => b.localeCompare(a));
  }, [baseList]);

  // Recap per TA / Angkatan (SMA IT) or per TA (SMP IT / All)
  const smaRecapRows = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        ta: string;
        angkatan: string;
        putra: number;
        putri: number;
        total: number;
        withDestination: number;
      }
    >();
    for (const a of baseList) {
      const ta = a.lastAcademicYear || '-';
      const angkatan = a.graduationYear || '-';
      const key = `${ta}|${angkatan}`;
      const row = map.get(key) || {
        key,
        ta,
        angkatan,
        putra: 0,
        putri: 0,
        total: 0,
        withDestination: 0,
      };
      if (a.gender === 'Putra') row.putra += 1;
      else row.putri += 1;
      if (a.nextDestination.trim()) row.withDestination += 1;
      row.total += 1;
      map.set(key, row);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.ta.localeCompare(a.ta) || b.angkatan.localeCompare(a.angkatan)
    );
  }, [baseList]);

  const smpRecapRows = useMemo(() => {
    const map = new Map<
      string,
      {
        ta: string;
        putra: number;
        putri: number;
        total: number;
        lanjutUq: number;
        lainnya: number;
      }
    >();
    for (const a of baseList) {
      const ta = a.lastAcademicYear || '-';
      const row = map.get(ta) || {
        ta,
        putra: 0,
        putri: 0,
        total: 0,
        lanjutUq: 0,
        lainnya: 0,
      };
      if (a.gender === 'Putra') row.putra += 1;
      else row.putri += 1;
      const dest = (a.nextDestination || '').toLowerCase();
      if (dest.includes('ummul quro') || dest.includes('sma it uq')) {
        row.lanjutUq += 1;
      } else {
        row.lainnya += 1;
      }
      row.total += 1;
      map.set(ta, row);
    }
    return Array.from(map.values()).sort((a, b) => b.ta.localeCompare(a.ta));
  }, [baseList]);

  const allRecapRows = useMemo(() => {
    const map = new Map<
      string,
      {
        ta: string;
        sma: number;
        smp: number;
        total: number;
      }
    >();
    for (const a of alumni) {
      const ta = a.lastAcademicYear || '-';
      const row = map.get(ta) || { ta, sma: 0, smp: 0, total: 0 };
      if (a.unitLevel === 'SMA IT') row.sma += 1;
      else row.smp += 1;
      row.total += 1;
      map.set(ta, row);
    }
    return Array.from(map.values()).sort((a, b) => b.ta.localeCompare(a.ta));
  }, [alumni]);

  const filtered = useMemo(() => {
    return baseList.filter((a) => {
      if (taFilter !== 'ALL' && a.lastAcademicYear !== taFilter) return false;
      if (
        mode !== 'smp' &&
        yearFilter !== 'ALL' &&
        a.graduationYear !== yearFilter
      ) {
        return false;
      }
      if (mode === 'all' && unitFilter !== 'ALL' && a.unitLevel !== unitFilter) {
        return false;
      }
      if (genderFilter !== 'ALL' && a.gender !== genderFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = [
          a.nis,
          a.fullName,
          a.lastAcademicYear,
          a.graduationYear,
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
  }, [baseList, mode, taFilter, yearFilter, unitFilter, genderFilter, search]);

  const smaCount = alumni.filter((a) => a.unitLevel === 'SMA IT').length;
  const smpCount = alumni.filter((a) => a.unitLevel === 'SMP IT').length;
  const putraCount = baseList.filter((a) => a.gender === 'Putra').length;
  const putriCount = baseList.filter((a) => a.gender === 'Putri').length;

  const headingTitle =
    mode === 'sma'
      ? 'Data Alumni SMA IT Ummul Quro Tasikmalaya'
      : mode === 'smp'
        ? 'Data Lulusan SMP IT Ummul Quro Tasikmalaya'
        : 'Data Alumni SMA IT & Lulusan SMP IT Ummul Quro Tasikmalaya';

  const addButtonLabel =
    mode === 'smp' ? 'Tambah Lulusan SMP' : 'Tambah Alumni';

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
            {mode === 'all'
              ? `Total ${alumni.length} data tercatat · Alumni SMA IT: ${smaCount} · Lulusan SMP IT: ${smpCount}`
              : mode === 'sma'
                ? `Total ${baseList.length} alumni SMA IT · Ikhwan: ${putraCount} · Akhwat: ${putriCount}`
                : `Total ${baseList.length} lulusan SMP IT · Ikhwan: ${putraCount} · Akhwat: ${putriCount}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportAlumniCsv(filtered, mode)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV ({filtered.length})</span>
          </button>
          {!readOnly && (
            <button
              type="button"
              onClick={onAddNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 text-white text-xs font-semibold rounded-lg hover:bg-amber-700 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{addButtonLabel}</span>
            </button>
          )}
        </div>
      </div>

      {/* Rekap Section */}
      {mode === 'sma' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-amber-50/50">
            <div className="flex items-center gap-2">
              <CalendarRange className="w-4 h-4 text-amber-700" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Rekap Alumni SMA IT per TA / Angkatan
                </h3>
                <p className="text-[11px] text-slate-500">
                  Klik baris rekap untuk menyaring daftar alumni pada TA / Angkatan tersebut
                </p>
              </div>
            </div>
            {(taFilter !== 'ALL' || yearFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setTaFilter('ALL');
                  setYearFilter('ALL');
                }}
                className="text-xs font-semibold text-amber-800 hover:underline cursor-pointer"
              >
                Tampilkan Semua TA / Angkatan
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-2.5 px-4">Tahun Ajaran (TA)</th>
                  <th className="py-2.5 px-4">Angkatan Lulus</th>
                  <th className="py-2.5 px-4 text-right">Ikhwan (Putra)</th>
                  <th className="py-2.5 px-4 text-right">Akhwat (Putri)</th>
                  <th className="py-2.5 px-4 text-right">Total Alumni</th>
                  <th className="py-2.5 px-4 text-right">Kelanjutan Terdata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {smaRecapRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      Belum ada data rekap Alumni SMA IT.
                    </td>
                  </tr>
                ) : (
                  smaRecapRows.map((row) => {
                    const selected =
                      taFilter === row.ta && yearFilter === row.angkatan;
                    return (
                      <tr
                        key={row.key}
                        onClick={() => {
                          if (selected) {
                            setTaFilter('ALL');
                            setYearFilter('ALL');
                          } else {
                            setTaFilter(row.ta);
                            setYearFilter(row.angkatan);
                          }
                        }}
                        className={`cursor-pointer transition-colors ${
                          selected
                            ? 'bg-amber-50 font-semibold'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">
                          TA {row.ta}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-amber-800 font-semibold">
                          Angkatan {row.angkatan}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                          {row.putra}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                          {row.putri}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-slate-900">
                          {row.total}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">
                          {row.withDestination} / {row.total}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'smp' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-emerald-50/50">
            <div className="flex items-center gap-2">
              <CalendarRange className="w-4 h-4 text-emerald-700" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Rekap Lulusan SMP IT per TA
                </h3>
                <p className="text-[11px] text-slate-500">
                  Klik baris TA untuk menyaring daftar lulusan SMP IT pada Tahun Ajaran tersebut
                </p>
              </div>
            </div>
            {taFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setTaFilter('ALL')}
                className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
              >
                Tampilkan Semua TA
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-2.5 px-4">Tahun Ajaran (TA)</th>
                  <th className="py-2.5 px-4 text-right">Ikhwan (Putra)</th>
                  <th className="py-2.5 px-4 text-right">Akhwat (Putri)</th>
                  <th className="py-2.5 px-4 text-right">Total Lulusan</th>
                  <th className="py-2.5 px-4 text-right">Lanjut SMA IT UQ</th>
                  <th className="py-2.5 px-4 text-right">Keluar / Lainnya</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {smpRecapRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      Belum ada data rekap Lulusan SMP IT.
                    </td>
                  </tr>
                ) : (
                  smpRecapRows.map((row) => {
                    const selected = taFilter === row.ta;
                    return (
                      <tr
                        key={row.ta}
                        onClick={() => setTaFilter(selected ? 'ALL' : row.ta)}
                        className={`cursor-pointer transition-colors ${
                          selected
                            ? 'bg-emerald-50 font-semibold'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">
                          TA {row.ta}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                          {row.putra}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                          {row.putri}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-slate-900">
                          {row.total}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">
                          {row.lanjutUq}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                          {row.lainnya}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mode === 'all' && allRecapRows.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
            <div className="flex items-center gap-2">
              <CalendarRange className="w-4 h-4 text-amber-700" />
              <h3 className="text-sm font-bold text-slate-900">
                Rekap per Tahun Ajaran
              </h3>
            </div>
            {taFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setTaFilter('ALL')}
                className="text-xs font-semibold text-amber-800 hover:underline cursor-pointer"
              >
                Tampilkan Semua TA
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-2.5 px-4">Tahun Ajaran (TA)</th>
                  <th className="py-2.5 px-4 text-right">Alumni SMA IT</th>
                  <th className="py-2.5 px-4 text-right">Lulusan SMP IT</th>
                  <th className="py-2.5 px-4 text-right">Total Tercatat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allRecapRows.map((row) => {
                  const selected = taFilter === row.ta;
                  return (
                    <tr
                      key={row.ta}
                      onClick={() => setTaFilter(selected ? 'ALL' : row.ta)}
                      className={`cursor-pointer transition-colors ${
                        selected
                          ? 'bg-amber-50 font-semibold'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">
                        TA {row.ta}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-indigo-800">
                        {row.sma}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-800">
                        {row.smp}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-slate-900">
                        {row.total}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari NIS, nama, kelas terakhir, daerah asal, kelanjutan studi..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-600"
          />
        </div>

        <select
          aria-label="Filter Tahun Ajaran"
          value={taFilter}
          onChange={(e) => setTaFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-amber-600"
        >
          <option value="ALL">Semua TA</option>
          {academicYears.map((ta) => (
            <option key={ta} value={ta}>
              TA {ta}
            </option>
          ))}
        </select>

        {mode !== 'smp' && (
          <select
            aria-label="Filter Angkatan Lulus"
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
        )}

        {mode === 'all' && (
          <select
            aria-label="Filter Unit"
            value={unitFilter}
            onChange={(e) =>
              setUnitFilter(e.target.value as 'ALL' | TargetLevel)
            }
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-amber-600"
          >
            <option value="ALL">Semua Unit</option>
            <option value="SMA IT">Alumni SMA IT</option>
            <option value="SMP IT">Lulusan SMP IT</option>
          </select>
        )}

        <select
          aria-label="Filter Gender"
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
                <th className="py-3 px-4">
                  {mode === 'smp' ? 'TA & NIS' : 'TA / Angkatan & NIS'}
                </th>
                <th className="py-3 px-4">
                  {mode === 'smp' ? 'Nama Lulusan & Gender' : 'Nama & Gender'}
                </th>
                <th className="py-3 px-4">Unit & Kelas Terakhir</th>
                <th className="py-3 px-4">Daerah Asal</th>
                <th className="py-3 px-4">Wali & Kontak</th>
                <th className="py-3 px-4">Kelanjutan / Catatan</th>
                {!readOnly && <th className="py-3 px-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={readOnly ? 6 : 7} className="py-12 text-center text-slate-500">
                    {alumni.length === 0
                      ? 'Belum ada data tercatat. Gunakan tombol "Naik Kelas & Impor PSB" di menu Santri Aktif saat pergantian tahun ajaran, atau tambahkan manual.'
                      : 'Tidak ada data yang cocok dengan filter saat ini.'}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {item.unitLevel === 'SMP IT' ? (
                        <span className="inline-block px-2 py-0.5 text-[11px] font-mono font-bold bg-emerald-100 text-emerald-900 rounded">
                          TA {item.lastAcademicYear}
                        </span>
                      ) : (
                        <>
                          <span className="inline-block px-2 py-0.5 text-[11px] font-mono font-bold bg-amber-100 text-amber-900 rounded">
                            Angkatan {item.graduationYear}
                          </span>
                          <div className="font-mono text-[11px] text-slate-500 mt-1">
                            TA {item.lastAcademicYear}
                          </div>
                        </>
                      )}
                      <div className="font-mono text-xs font-semibold text-slate-800 mt-1">
                        {item.nis}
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

                    {!readOnly && (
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
                    )}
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
