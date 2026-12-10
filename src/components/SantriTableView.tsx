import { useMemo, useState } from 'react';
import { Download, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { Gender } from '../types/psb';
import {
  ActiveStudent,
  ALL_GRADES,
  GradeLevel,
  SMA_GRADES,
  SMP_GRADES,
  STUDENT_STATUS_LABELS,
  StudentStatus,
} from '../types/santri';
import { exportSantriCsv } from './SantriOverviewView';

interface SantriTableViewProps {
  mode: 'smp' | 'sma' | 'all';
  students: ActiveStudent[];
  activeYear: string;
  onAddNew: (defaultUnit?: 'SMP IT' | 'SMA IT') => void;
  onEdit: (student: ActiveStudent) => void;
  onDelete: (student: ActiveStudent) => void;
}

const STATUS_STYLE: Record<StudentStatus, string> = {
  aktif: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  cuti_izin: 'text-amber-800 bg-amber-50 border-amber-200',
  mutasi_keluar: 'text-red-700 bg-red-50 border-red-200',
  lulus: 'text-sky-700 bg-sky-50 border-sky-200',
};

export function SantriTableView({
  mode,
  students,
  activeYear,
  onAddNew,
  onEdit,
  onDelete,
}: SantriTableViewProps) {
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState<'ALL' | Gender>('ALL');
  const [gradeFilter, setGradeFilter] = useState<'ALL' | GradeLevel>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | StudentStatus>('ALL');
  const [unitFilter, setUnitFilter] = useState<'ALL' | 'SMP IT' | 'SMA IT'>('ALL');

  const baseList = useMemo(() => {
    return students.filter((s) => {
      if (mode === 'smp' && s.unitLevel !== 'SMP IT') return false;
      if (mode === 'sma' && s.unitLevel !== 'SMA IT') return false;
      return true;
    });
  }, [students, mode]);

  const filtered = useMemo(() => {
    return baseList.filter((s) => {
      if (mode === 'all' && unitFilter !== 'ALL' && s.unitLevel !== unitFilter) {
        return false;
      }
      if (genderFilter !== 'ALL' && s.gender !== genderFilter) return false;
      if (gradeFilter !== 'ALL' && s.gradeLevel !== gradeFilter) return false;
      if (statusFilter !== 'ALL' && s.studentStatus !== statusFilter) return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = [
          s.nis,
          s.fullName,
          s.className,
          s.dormitoryRoom,
          s.originRegion,
          s.programTrack,
          s.guardianName,
          s.guardianPhone,
          s.notes,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    baseList,
    mode,
    unitFilter,
    genderFilter,
    gradeFilter,
    statusFilter,
    search,
  ]);

  const gradeOptions =
    mode === 'smp'
      ? SMP_GRADES
      : mode === 'sma'
        ? SMA_GRADES
        : unitFilter === 'SMP IT'
          ? SMP_GRADES
          : unitFilter === 'SMA IT'
            ? SMA_GRADES
            : ALL_GRADES;

  const activeOnlyCount = baseList.filter((s) => s.studentStatus === 'aktif').length;
  const putraCount = baseList.filter((s) => s.gender === 'Putra').length;
  const putriCount = baseList.filter((s) => s.gender === 'Putri').length;

  const titleText =
    mode === 'smp'
      ? 'Data Santri Aktif SMP IT Ummul Quro Tasikmalaya (Kelas 7–9)'
      : mode === 'sma'
        ? 'Data Santri Aktif SMA IT Ummul Quro Tasikmalaya (Kelas 10–12)'
        : 'Seluruh Data Santri SMP IT & SMA IT Ummul Quro Tasikmalaya';

  return (
    <div className="space-y-5">
      {/* Header Summary Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900">{titleText}</h2>
          <p className="text-xs text-slate-500 tabular-nums">
            Total {baseList.length} santri · Aktif Belajar: {activeOnlyCount} · Ikhwan (Putra): {putraCount} · Akhwat (Putri): {putriCount}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportSantriCsv(filtered, activeYear)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV ({filtered.length})</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onAddNew(mode === 'sma' ? 'SMA IT' : 'SMP IT')
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-sky-700 text-white text-xs font-semibold rounded-lg hover:bg-sky-800 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Santri</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari NIS, nama santri, rombel, asrama, daerah, wali..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-sky-700"
          />
        </div>

        {mode === 'all' && (
          <select
            aria-label="Filter Unit Jenjang"
            value={unitFilter}
            onChange={(e) => {
              setUnitFilter(e.target.value as 'ALL' | 'SMP IT' | 'SMA IT');
              setGradeFilter('ALL');
            }}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-sky-700"
          >
            <option value="ALL">Semua Unit</option>
            <option value="SMP IT">SMP IT</option>
            <option value="SMA IT">SMA IT</option>
          </select>
        )}

        <select
          aria-label="Filter Tingkat Kelas"
          value={gradeFilter}
          onChange={(e) => setGradeFilter(e.target.value as 'ALL' | GradeLevel)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-sky-700"
        >
          <option value="ALL">Semua Tingkat</option>
          {gradeOptions.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter Gender"
          value={genderFilter}
          onChange={(e) => setGenderFilter(e.target.value as 'ALL' | Gender)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-sky-700"
        >
          <option value="ALL">Semua Gender</option>
          <option value="Putra">Ikhwan (Putra)</option>
          <option value="Putri">Akhwat (Putri)</option>
        </select>

        <select
          aria-label="Filter Status Santri"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'ALL' | StudentStatus)
          }
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-sky-700"
        >
          <option value="ALL">Semua Status</option>
          <option value="aktif">Aktif Belajar</option>
          <option value="cuti_izin">Izin / Cuti</option>
          <option value="mutasi_keluar">Mutasi / Keluar</option>
          <option value="lulus">Lulus / Alumni</option>
        </select>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="py-3 px-4">NIS & TA</th>
                <th className="py-3 px-4">Nama Santri & Gender</th>
                <th className="py-3 px-4">Unit, Kelas & Asrama</th>
                <th className="py-3 px-4">Program & Daerah Asal</th>
                <th className="py-3 px-4">Wali Santri</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    Tidak ada data santri yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono text-xs font-bold text-slate-900">
                        {item.nis}
                      </div>
                      <div className="font-mono text-[11px] text-sky-700 mt-0.5">
                        TA {item.academicYear}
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

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">
                        {item.unitLevel} · {item.gradeLevel} ({item.className})
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {item.dormitoryRoom || 'Asrama belum dicatat'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">
                        {item.programTrack}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Asal: {item.originRegion}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-800">
                        {item.guardianName}
                      </div>
                      <div className="font-mono text-xs text-slate-500 mt-0.5 tabular-nums">
                        {item.guardianPhone}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 max-w-[200px]">
                      <span
                        className={`inline-block text-xs font-semibold px-2 py-0.5 border rounded-md ${
                          STATUS_STYLE[item.studentStatus]
                        }`}
                      >
                        {STUDENT_STATUS_LABELS[item.studentStatus]}
                      </span>
                      {item.notes && (
                        <div className="text-xs text-slate-500 mt-1 line-clamp-2">
                          {item.notes}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(item)}
                          title="Edit data santri"
                          className="p-1.5 text-slate-600 hover:text-sky-700 hover:bg-sky-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(item)}
                          title="Hapus data santri"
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
