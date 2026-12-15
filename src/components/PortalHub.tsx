import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpenCheck,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  Eye,
  GraduationCap,
  LogOut,
  Users,
} from 'lucide-react';
import { useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  AcademicYearConfig,
  isPairedCyclePsbYear,
} from '../services/academicYearService';
import { loadQuotaTargetsForYear } from '../services/quotaService';
import { Applicant, Lead } from '../types/psb';
import { ActiveStudent, Alumni } from '../types/santri';

interface PortalHubProps {
  applicants: Applicant[];
  leads: Lead[];
  students: ActiveStudent[];
  alumni?: Alumni[];
  santriYear: string;
  taConfig: AcademicYearConfig;
  availableYears: string[];
  yearRecordCounts?: Record<string, number>;
  totalAllApplicantsCount?: number;
  quotaVersion?: number;
  loading: boolean;
  onChangeActiveYear: (year: string) => void;
  onOpenTaModal: () => void;
  onSelectPortal: (portal: 'psb' | 'santri' | 'alumni') => void;
}

export function PortalHub({
  applicants,
  leads: _leads,
  students,
  alumni = [],
  santriYear,
  taConfig,
  availableYears,
  yearRecordCounts = {},
  totalAllApplicantsCount,
  quotaVersion = 0,
  loading,
  onChangeActiveYear,
  onOpenTaModal,
  onSelectPortal,
}: PortalHubProps) {
  const { user, isAdmin, isViewer, authError, clearAuthError, logout } =
    useAuth();

  // PSB metrics
  const psbActiveApplicants = applicants.filter(
    (a) => a.status !== 'mengundurkan_diri'
  );
  const psbPutra = psbActiveApplicants.filter((a) => a.gender === 'Putra').length;
  const psbPutri = psbActiveApplicants.filter((a) => a.gender === 'Putri').length;

  const totalQuotaTarget = useMemo(() => {
    void quotaVersion;
    const t = loadQuotaTargetsForYear(taConfig.activeYear, availableYears);
    return (
      t.eksternalSmp.putra +
      t.eksternalSmp.putri +
      t.internalSma.putra +
      t.internalSma.putri +
      t.eksternalSma.putra +
      t.eksternalSma.putri
    );
  }, [taConfig.activeYear, availableYears, quotaVersion]);

  const quotaProgressPct =
    totalQuotaTarget > 0
      ? Math.min(Math.round((psbActiveApplicants.length / totalQuotaTarget) * 100), 999)
      : 0;

  // Santri Aktif metrics
  const santriSmpCount = students.filter((s) => s.unitLevel === 'SMP IT').length;
  const santriSmaCount = students.filter((s) => s.unitLevel === 'SMA IT').length;
  const santriPutra = students.filter((s) => s.gender === 'Putra').length;
  const santriPutri = students.filter((s) => s.gender === 'Putri').length;

  // Data Alumni metrics
  const alumniSmaCount = alumni.filter((a) => a.unitLevel === 'SMA IT').length;
  const alumniSmpCount = alumni.filter((a) => a.unitLevel === 'SMP IT').length;
  const alumniPutra = alumni.filter((a) => a.gender === 'Putra').length;
  const alumniPutri = alumni.filter((a) => a.gender === 'Putri').length;

  const psbCardYear =
    taConfig.activeYear === 'ALL' ? 'Semua TA' : `TA ${taConfig.activeYear}`;
  const santriCardYear =
    santriYear === 'ALL' ? 'Semua TA' : `TA ${santriYear}`;
  const isBasisDataPsb =
    taConfig.activeYear !== 'ALL' && !isPairedCyclePsbYear(taConfig.activeYear);

  const yearSummaryLine =
    taConfig.activeYear === 'ALL'
      ? 'Menampilkan Semua Tahun Ajaran'
      : isBasisDataPsb
        ? `PSB TA ${taConfig.activeYear} (Basis Data) · Santri Aktif TA ${santriYear}`
        : santriYear !== taConfig.activeYear
          ? `PSB TA ${taConfig.activeYear} · Santri Aktif TA ${santriYear}`
          : `Tahun Ajaran ${taConfig.activeYear}`;

  return (
    <div className="min-h-screen bg-slate-100/80 flex flex-col">
      {/* Compact Modern Emerald App Header */}
      <header className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-900 text-white shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 sm:py-4 flex flex-wrap items-center justify-between gap-3">
          {/* Brand + 1-line Subtitle */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur-sm flex items-center justify-center shrink-0 shadow-inner">
              <BookOpenCheck className="w-5 h-5 text-emerald-100" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
                Portal Data Ummul Quro Tasikmalaya
              </h1>
              <p className="text-xs text-emerald-100/85 truncate">
                SMP IT &amp; SMA IT · Sistem Terpadu PSB, Santri Aktif &amp; Data Alumni
              </p>
            </div>
          </div>

          {/* Right Controls: TA Dropdown + (Admin) Kelola TA + Viewer Badge + Account */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto justify-between sm:justify-end">
            {isViewer && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold bg-amber-400 text-slate-950 rounded-lg shadow-xs whitespace-nowrap">
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span>Mode Hanya Baca</span>
              </span>
            )}

            <div className="inline-flex items-center gap-1 bg-white/10 ring-1 ring-white/20 rounded-xl p-1">
              <div className="relative">
                <select
                  aria-label="Pilih Tahun Ajaran"
                  value={taConfig.activeYear}
                  onChange={(e) => onChangeActiveYear(e.target.value)}
                  className="appearance-none bg-white text-slate-900 text-xs font-mono font-bold pl-2.5 pr-7 py-1.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 cursor-pointer"
                >
                  {availableYears.map((yr) => {
                    const cnt = yearRecordCounts[yr] ?? 0;
                    return (
                      <option key={yr} value={yr}>
                        TA {yr}
                        {cnt > 0 ? ` (${cnt})` : ''}
                      </option>
                    );
                  })}
                  <option value="ALL">
                    Semua TA
                    {typeof totalAllApplicantsCount === 'number'
                      ? ` (${totalAllApplicantsCount})`
                      : ''}
                  </option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenTaModal}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/15 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CalendarRange className="w-3.5 h-3.5 text-emerald-200" />
                  <span>Kelola TA</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={logout}
              title="Keluar akun Google"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 ring-1 ring-white/20 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-emerald-200" />
              <span className="max-w-[120px] truncate">
                {user?.email ? user.email.split('@')[0] : 'Keluar'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col justify-center px-4 sm:px-6 py-5 sm:py-8">
        <div className="max-w-6xl w-full mx-auto space-y-4 sm:space-y-5">
          {/* Auth Error Alert */}
          {authError && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-start justify-between gap-3 text-xs text-red-800 shadow-sm">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div className="leading-relaxed break-words">{authError}</div>
              </div>
              <button
                type="button"
                onClick={clearAuthError}
                className="text-xs font-semibold text-red-700 hover:underline shrink-0 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}

          {/* Compact Section Header */}
          <div className="flex flex-wrap items-end justify-between gap-2 px-0.5">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                Pilih Dashboard Data yang Ingin Dibuka
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  {yearSummaryLine} ·{' '}
                  {isAdmin
                    ? 'Mode Admin (Akses Penuh)'
                    : 'Mode Hanya Baca (Viewer)'}
                </span>
              </p>
            </div>
          </div>

          {/* 3-Column Bento App Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 items-stretch">
            {/* App Card 1: Dashboard PSB */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => onSelectPortal('psb')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectPortal('psb');
                }
              }}
              className="group relative bg-white rounded-2xl border border-slate-200/90 hover:border-emerald-500/70 p-5 sm:p-6 shadow-sm hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.99] transition-all duration-200 flex flex-col justify-between gap-5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white shadow-md shadow-emerald-900/15 ring-4 ring-emerald-50 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-200">
                      <GraduationCap className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-emerald-700 font-mono truncate">
                        PSB · {psbCardYear}
                        {isBasisDataPsb ? ' (Basis Data)' : ''}
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 tracking-tight truncate">
                        Dashboard PSB
                      </h3>
                    </div>
                  </div>
                </div>

                <p className="text-sm text-slate-600 leading-snug">
                  {isViewer
                    ? 'Lihat ringkasan pendaftar baru, capaian kuota, laporan & profil santri.'
                    : 'Kelola pendaftar baru, target kuota, dan prospek wali.'}
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-50 group-hover:bg-emerald-50/50 border border-slate-200/70 rounded-xl px-3.5 py-3 transition-colors">
                    <div className="text-xs font-medium text-slate-500">
                      Total Pendaftar
                    </div>
                    <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                      {loading ? '—' : psbActiveApplicants.length}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                      {psbPutra} Putra · {psbPutri} Putri
                    </div>
                  </div>

                  <div className="bg-slate-50 group-hover:bg-emerald-50/50 border border-slate-200/70 rounded-xl px-3.5 py-3 transition-colors">
                    <div className="text-xs font-medium text-slate-500">
                      Target Kuota
                    </div>
                    <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                      {totalQuotaTarget}
                    </div>
                    <div className="text-[11px] text-emerald-700 font-medium font-mono tabular-nums mt-0.5">
                      {loading ? '—' : `${quotaProgressPct}% terisi`}
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPortal('psb');
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
              >
                <span>Masuk ke PSB</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>

            {/* App Card 2: Dashboard Santri Aktif */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => onSelectPortal('santri')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectPortal('santri');
                }
              }}
              className="group relative bg-white rounded-2xl border border-slate-200/90 hover:border-sky-500/70 p-5 sm:p-6 shadow-sm hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.99] transition-all duration-200 flex flex-col justify-between gap-5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-700 text-white shadow-md shadow-sky-900/15 ring-4 ring-sky-50 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-200">
                      <Users className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-sky-700 font-mono truncate">
                        Santri · {santriCardYear}
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 tracking-tight truncate">
                        Dashboard Santri Aktif
                      </h3>
                    </div>
                  </div>
                </div>

                <p className="text-sm text-slate-600 leading-snug">
                  Pantau data santri aktif SMP IT (7–9) &amp; SMA IT (10–12).
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-50 group-hover:bg-sky-50/50 border border-slate-200/70 rounded-xl px-3.5 py-3 transition-colors">
                    <div className="text-xs font-medium text-slate-500">
                      Total Santri Aktif
                    </div>
                    <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                      {loading ? '—' : students.length}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                      {santriPutra} Putra · {santriPutri} Putri
                    </div>
                  </div>

                  <div className="bg-slate-50 group-hover:bg-sky-50/50 border border-slate-200/70 rounded-xl px-3.5 py-3 transition-colors">
                    <div className="text-xs font-medium text-slate-500">
                      Sebaran Unit
                    </div>
                    <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                      {loading ? '—' : `${santriSmpCount} / ${santriSmaCount}`}
                    </div>
                    <div className="text-[11px] text-sky-700 font-medium font-mono mt-0.5">
                      SMP IT · SMA IT
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPortal('santri');
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-sky-700 hover:bg-sky-800 active:bg-sky-900 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
              >
                <span>Masuk ke Santri Aktif</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>

            {/* App Card 3: Dashboard Data Alumni */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => onSelectPortal('alumni')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectPortal('alumni');
                }
              }}
              className="group relative bg-white rounded-2xl border border-slate-200/90 hover:border-amber-500/70 p-5 sm:p-6 shadow-sm hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.99] transition-all duration-200 flex flex-col justify-between gap-5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md shadow-amber-900/15 ring-4 ring-amber-50 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-200">
                      <Award className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-amber-700 font-mono truncate">
                        Alumni · Semua Angkatan
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 tracking-tight truncate">
                        Dashboard Data Alumni
                      </h3>
                    </div>
                  </div>
                </div>

                <p className="text-sm text-slate-600 leading-snug">
                  Arsip Alumni SMA IT &amp; Lulusan SMP IT beserta kelanjutan studi.
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-50 group-hover:bg-amber-50/50 border border-slate-200/70 rounded-xl px-3.5 py-3 transition-colors">
                    <div className="text-xs font-medium text-slate-500">
                      Total Tercatat
                    </div>
                    <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                      {loading ? '—' : alumni.length}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                      {alumniPutra} Putra · {alumniPutri} Putri
                    </div>
                  </div>

                  <div className="bg-slate-50 group-hover:bg-amber-50/50 border border-slate-200/70 rounded-xl px-3.5 py-3 transition-colors">
                    <div className="text-xs font-medium text-slate-500">
                      SMA IT / SMP IT
                    </div>
                    <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                      {loading ? '—' : `${alumniSmaCount} / ${alumniSmpCount}`}
                    </div>
                    <div className="text-[11px] text-amber-700 font-medium font-mono mt-0.5">
                      Alumni · Lulusan
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPortal('alumni');
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
              >
                <span>Masuk ke Data Alumni</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
