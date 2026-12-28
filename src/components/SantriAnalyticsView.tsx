import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Download } from 'lucide-react';
import {
  ActiveStudent,
  ALL_GRADES,
  cleanParentOccupation,
  SIBLING_FOLLOWUP_LABELS,
  SiblingFollowUpStatus,
  SMA_GRADES,
  SMP_GRADES,
} from '../types/santri';
import { exportSantriCsv } from './SantriOverviewView';

interface SantriAnalyticsViewProps {
  students: ActiveStudent[];
  allStudents: ActiveStudent[];
  activeYear: string;
  loading?: boolean;
}

interface BarItem {
  label: string;
  count: number;
}

function groupAndCount(values: string[], fallback = 'Tidak Diisi'): BarItem[] {
  const map = new Map<string, { label: string; count: number }>();
  for (const raw of values) {
    const label = (raw || '').trim() || fallback;
    const key = label.toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(key, { label, count: 1 });
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => b.count - a.count || a.label.localeCompare(b.label)
  );
}

export function SantriAnalyticsView({
  students,
  allStudents,
  activeYear,
  loading = false,
}: SantriAnalyticsViewProps) {
  const [unitFilter, setUnitFilter] = useState<'ALL' | 'SMP IT' | 'SMA IT'>('ALL');
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});

  const scoped = useMemo(() => {
    if (unitFilter === 'ALL') return students;
    return students.filter((s) => s.unitLevel === unitFilter);
  }, [students, unitFilter]);

  const total = scoped.length;
  const putraCount = scoped.filter((s) => s.gender === 'Putra').length;
  const putriCount = scoped.filter((s) => s.gender === 'Putri').length;
  const smpStudents = scoped.filter((s) => s.unitLevel === 'SMP IT');
  const smaStudents = scoped.filter((s) => s.unitLevel === 'SMA IT');

  const gradeList =
    unitFilter === 'SMP IT'
      ? SMP_GRADES
      : unitFilter === 'SMA IT'
        ? SMA_GRADES
        : ALL_GRADES;

  const gradeStats = useMemo(() => {
    return gradeList.map((grade) => {
      const list = scoped.filter((s) => s.gradeLevel === grade);
      const putra = list.filter((s) => s.gender === 'Putra').length;
      const putri = list.filter((s) => s.gender === 'Putri').length;
      return {
        grade,
        putra,
        putri,
        total: list.length,
      };
    });
  }, [gradeList, scoped]);

  const maxGradeTotal = Math.max(1, ...gradeStats.map((g) => g.total));

  const yearComparison = useMemo(() => {
    const map = new Map<
      string,
      { year: string; smp: number; sma: number; total: number }
    >();
    for (const s of allStudents) {
      if (unitFilter !== 'ALL' && s.unitLevel !== unitFilter) continue;
      const yr = s.academicYear || '-';
      const entry = map.get(yr) || { year: yr, smp: 0, sma: 0, total: 0 };
      if (s.unitLevel === 'SMP IT') entry.smp += 1;
      else entry.sma += 1;
      entry.total += 1;
      map.set(yr, entry);
    }
    return Array.from(map.values()).sort((a, b) => a.year.localeCompare(b.year));
  }, [allStudents, unitFilter]);

  const maxYearTotal = Math.max(1, ...yearComparison.map((y) => y.total));

  const classStats = useMemo(
    () => groupAndCount(scoped.map((s) => s.className), 'Tanpa Rombel'),
    [scoped]
  );

  const schoolStats = useMemo(
    () => groupAndCount(scoped.map((s) => s.originSchool), 'Belum Diisi'),
    [scoped]
  );

  const regionStats = useMemo(
    () => groupAndCount(scoped.map((s) => s.originRegion), 'Belum Diisi'),
    [scoped]
  );

  const { occupationStats, unfilledOccupationCount } = useMemo(() => {
    const filled: string[] = [];
    let unfilled = 0;
    for (const s of scoped) {
      const occ = cleanParentOccupation(s.parentOccupation);
      if (occ) filled.push(occ);
      else unfilled += 1;
    }
    return {
      occupationStats: groupAndCount(filled),
      unfilledOccupationCount: unfilled,
    };
  }, [scoped]);

  const siblingStudents = useMemo(
    () =>
      scoped.filter(
        (s) =>
          s.siblingFollowUpStatus !== 'tidak_ada' ||
          (s.siblingName || '').trim().length > 0
      ),
    [scoped]
  );

  const siblingStatusStats = useMemo(() => {
    const statuses: SiblingFollowUpStatus[] = [
      'potensial_psb',
      'sudah_difollow_up',
      'sudah_daftar',
    ];
    return statuses.map((st) => ({
      label: SIBLING_FOLLOWUP_LABELS[st],
      count: siblingStudents.filter((s) => s.siblingFollowUpStatus === st).length,
    }));
  }, [siblingStudents]);

  const siblingTargetStats = useMemo(
    () =>
      groupAndCount(
        siblingStudents.map((s) =>
          (s.siblingTargetYear || '').trim()
            ? `TA ${s.siblingTargetYear.trim()}`
            : 'Target Belum Diisi'
        )
      ).sort((a, b) => a.label.localeCompare(b.label)),
    [siblingStudents]
  );

  const toggleCard = (key: string) => {
    setExpandedCards((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderRankingCard = (
    title: string,
    subtitle: string,
    rows: BarItem[],
    denominator: number,
    options?: {
      limit?: number;
      barColorClass?: string;
      emptyText?: string;
    }
  ) => {
    const limit = options?.limit ?? 6;
    const barColorClass = options?.barColorClass ?? 'bg-sky-600';
    const isCollapsible = rows.length > limit;
    const isExpanded = Boolean(expandedCards[title]);
    const visible = isCollapsible && isExpanded ? rows : rows.slice(0, limit);
    const maxCount = Math.max(1, ...rows.map((r) => r.count));

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          </div>

          {rows.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              {options?.emptyText || 'Belum ada data tercatat.'}
            </div>
          ) : (
            <div className="space-y-3">
              {visible.map((row) => {
                const sharePct =
                  denominator > 0
                    ? Math.min(100, Math.round((row.count / denominator) * 100))
                    : 0;
                const widthPct = Math.min(
                  100,
                  Math.max(row.count > 0 ? 3 : 0, Math.round((row.count / maxCount) * 100))
                );
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="text-slate-800 font-medium truncate">
                        {row.label}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 shrink-0">
                        {row.count} ({sharePct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${barColorClass} rounded-full transition-all`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {isCollapsible && (
          <button
            type="button"
            onClick={() => toggleCard(title)}
            className="inline-flex items-center justify-center gap-1 pt-2 border-t border-slate-100 text-xs font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
          >
            <span>
              {isExpanded
                ? 'Tampilkan Lebih Sedikit'
                : `Tampilkan Semua (${rows.length})`}
            </span>
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse"
            />
          ))}
        </div>
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Laporan &amp; Analitik Santri Aktif ·{' '}
            {activeYear === 'ALL' ? 'Semua TA' : `TA ${activeYear}`}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ringkasan grafik distribusi jenjang, tingkat kelas, rombel, asal sekolah, daerah, profesi wali, dan prospek saudara kandung.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex bg-slate-100 border border-slate-200 rounded-lg p-1 text-xs font-semibold">
            {(['ALL', 'SMP IT', 'SMA IT'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setUnitFilter(opt)}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                  unitFilter === opt
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt === 'ALL' ? 'Semua Unit' : opt}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => exportSantriCsv(scoped, activeYear)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV ({scoped.length})</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Total Santri Aktif
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {total}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            Ikhwan {putraCount} · Akhwat {putriCount}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wide text-sky-700">
            Santri SMP IT (7–9)
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-sky-900">
            {smpStudents.length}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {total > 0 ? Math.round((smpStudents.length / total) * 100) : 0}% dari total
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wide text-teal-700">
            Santri SMA IT (10–12)
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-teal-900">
            {smaStudents.length}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {total > 0 ? Math.round((smaStudents.length / total) * 100) : 0}% dari total
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wide text-amber-700">
            Prospek Saudara Kandung
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-900">
            {siblingStudents.length}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {total > 0 ? Math.round((siblingStudents.length / total) * 100) : 0}% santri punya adik terdata
          </div>
        </div>
      </div>

      {/* Distribusi Tingkat Kelas & Gender + Perbandingan Antar TA */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Grafik Santri per Tingkat Kelas &amp; Gender
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Perbandingan Putra (Ikhwan) dan Putri (Akhwat) per tingkat
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-600 shrink-0">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-sky-600 inline-block" />
                Ikhwan
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-teal-500 inline-block" />
                Akhwat
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {gradeStats.map((g) => {
              const barPct = Math.round((g.total / maxGradeTotal) * 100);
              const putraPct = g.total > 0 ? (g.putra / g.total) * barPct : 0;
              const putriPct = g.total > 0 ? (g.putri / g.total) * barPct : 0;
              return (
                <div key={g.grade} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {g.grade}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600">
                      {g.total} santri ({g.putra} L · {g.putri} P)
                    </span>
                  </div>
                  <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex">
                    {putraPct > 0 && (
                      <div
                        className="h-full bg-sky-600 transition-all"
                        style={{ width: `${putraPct}%` }}
                        title={`Ikhwan: ${g.putra}`}
                      />
                    )}
                    {putriPct > 0 && (
                      <div
                        className="h-full bg-teal-500 transition-all"
                        style={{ width: `${putriPct}%` }}
                        title={`Akhwat: ${g.putri}`}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Perbandingan Santri per Tahun Ajaran
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Rekap total seluruh TA tercatat pada database
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-600 shrink-0">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-sky-600 inline-block" />
                SMP IT
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500 inline-block" />
                SMA IT
              </span>
            </div>
          </div>

          {yearComparison.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Belum ada data santri tercatat.
            </div>
          ) : (
            <div className="space-y-3">
              {yearComparison.map((row) => {
                const barPct = Math.round((row.total / maxYearTotal) * 100);
                const smpPct = row.total > 0 ? (row.smp / row.total) * barPct : 0;
                const smaPct = row.total > 0 ? (row.sma / row.total) * barPct : 0;
                return (
                  <div key={row.year} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-slate-800">
                        TA {row.year}
                        {row.year === activeYear ? ' (aktif)' : ''}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {row.total} santri ({row.smp} SMP · {row.sma} SMA)
                      </span>
                    </div>
                    <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex">
                      {smpPct > 0 && (
                        <div
                          className="h-full bg-sky-600 transition-all"
                          style={{ width: `${smpPct}%` }}
                          title={`SMP IT: ${row.smp}`}
                        />
                      )}
                      {smaPct > 0 && (
                        <div
                          className="h-full bg-indigo-500 transition-all"
                          style={{ width: `${smaPct}%` }}
                          title={`SMA IT: ${row.sma}`}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bar Rankings Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {renderRankingCard(
          'Distribusi Rombel / Kelas',
          `Sebaran santri di ${classStats.length} rombel`,
          classStats,
          total,
          { barColorClass: 'bg-sky-600', limit: 6 }
        )}

        {renderRankingCard(
          'Daerah / Kota Asal Santri',
          `Sebaran dari ${regionStats.length} daerah`,
          regionStats,
          total,
          { barColorClass: 'bg-teal-600', limit: 6 }
        )}

        {renderRankingCard(
          'Asal Sekolah Santri',
          `Sebaran dari ${schoolStats.length} sekolah asal`,
          schoolStats,
          total,
          { barColorClass: 'bg-indigo-600', limit: 6 }
        )}

        {renderRankingCard(
          'Profesi / Pekerjaan Orang Tua',
          unfilledOccupationCount > 0
            ? `${total - unfilledOccupationCount} terisi · ${unfilledOccupationCount} belum diisi`
            : `Seluruh ${total} data terisi`,
          occupationStats,
          total - unfilledOccupationCount,
          {
            barColorClass: 'bg-emerald-600',
            limit: 6,
            emptyText: 'Belum ada data profesi orang tua yang diisi.',
          }
        )}
      </div>

      {/* Sibling Follow Up Bar Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {renderRankingCard(
          'Status Follow Up Saudara Kandung',
          `${siblingStudents.length} santri memiliki prospek adik kandung`,
          siblingStatusStats,
          siblingStudents.length,
          {
            barColorClass: 'bg-amber-500',
            limit: 5,
            emptyText: 'Belum ada saudara kandung yang didata.',
          }
        )}

        {renderRankingCard(
          'Target TA PSB Saudara Kandung',
          'Potensi calon pendaftar per tahun ajaran',
          siblingTargetStats,
          siblingStudents.length,
          {
            barColorClass: 'bg-teal-600',
            limit: 6,
            emptyText: 'Belum ada target TA PSB saudara kandung.',
          }
        )}
      </div>
    </div>
  );
}
