import {
  AlertCircle,
  ArrowRight,
  BookOpenCheck,
  CalendarRange,
  CheckCircle2,
  Copy,
  GraduationCap,
  LogIn,
  LogOut,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { AcademicYearConfig } from '../services/academicYearService';
import { Applicant, Lead } from '../types/psb';
import { ActiveStudent } from '../types/santri';

interface PortalHubProps {
  applicants: Applicant[];
  leads: Lead[];
  students: ActiveStudent[];
  taConfig: AcademicYearConfig;
  availableYears: string[];
  loading: boolean;
  requestPending?: boolean;
  requestingAccess?: boolean;
  pendingRequestsCount?: number;
  onRequestAccess?: () => Promise<void>;
  onChangeActiveYear: (year: string) => void;
  onOpenTaModal: () => void;
  onSelectPortal: (portal: 'psb' | 'santri') => void;
}

export function PortalHub({
  applicants,
  leads,
  students,
  taConfig,
  availableYears,
  loading,
  requestPending = false,
  requestingAccess = false,
  pendingRequestsCount = 0,
  onRequestAccess,
  onChangeActiveYear,
  onOpenTaModal,
  onSelectPortal,
}: PortalHubProps) {
  const {
    user,
    isAdmin,
    authError,
    signingIn,
    clearAuthError,
    signInWithGoogle,
    logout,
  } = useAuth();
  const [copiedUid, setCopiedUid] = useState(false);
  const isCloudMode = Boolean(user && user.emailVerified);

  // PSB metrics
  const psbActiveApplicants = applicants.filter(
    (a) => a.status !== 'mengundurkan_diri'
  );
  const psbInternal = psbActiveApplicants.filter(
    (a) => a.track === 'internal_sma'
  );
  const psbEksSmp = psbActiveApplicants.filter(
    (a) => a.track === 'eksternal_smp'
  );
  const psbEksSma = psbActiveApplicants.filter(
    (a) => a.track === 'eksternal_sma'
  );
  const psbPutra = psbActiveApplicants.filter((a) => a.gender === 'Putra').length;
  const psbPutri = psbActiveApplicants.filter((a) => a.gender === 'Putri').length;

  // Santri Aktif metrics
  const santriSmp = students.filter((s) => s.unitLevel === 'SMP IT');
  const santriSma = students.filter((s) => s.unitLevel === 'SMA IT');
  const santriIkhwan = students.filter((s) => s.gender === 'Putra').length;
  const santriAkhwat = students.filter((s) => s.gender === 'Putri').length;
  const uniqueOriginSchools = new Set(
    students
      .map((s) => s.originSchool.trim().toLowerCase())
      .filter((name) => name.length > 0)
  ).size;

  const yearLabel =
    taConfig.activeYear === 'ALL' ? 'Semua TA' : `TA ${taConfig.activeYear}`;

  const handleCopyUid = () => {
    if (!user?.uid) return;
    navigator.clipboard?.writeText(user.uid);
    setCopiedUid(true);
    setTimeout(() => setCopiedUid(false), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Institution Bar */}
      <header className="bg-white border-b border-slate-200 px-5 lg:px-10 py-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-700 flex items-center justify-center shrink-0">
              <BookOpenCheck className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                Portal Data Terpadu Pesantren
              </div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                SMP IT - SMA IT Ummul Quro Tasikmalaya
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Tahun Ajaran Switcher */}
            <div className="inline-flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-lg p-1">
              <select
                aria-label="Pilih Tahun Ajaran"
                value={taConfig.activeYear}
                onChange={(e) => onChangeActiveYear(e.target.value)}
                className="bg-white text-xs font-mono font-bold text-slate-900 px-2.5 py-1.5 rounded-md border border-slate-200 focus:outline-none focus:border-teal-700 cursor-pointer"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    TA {yr}
                  </option>
                ))}
                <option value="ALL">Semua TA</option>
              </select>
              <button
                type="button"
                onClick={onOpenTaModal}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-white rounded-md transition-colors cursor-pointer"
              >
                <CalendarRange className="w-3.5 h-3.5 text-teal-700" />
                <span>Kelola TA</span>
                {isCloudMode && isAdmin && pendingRequestsCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-amber-600 text-white rounded">
                    {pendingRequestsCount}
                  </span>
                )}
              </button>
            </div>

            {isCloudMode ? (
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>
                  {user?.email
                    ? `${user.email.split('@')[0]} (${isAdmin ? 'Admin' : 'Tim'})`
                    : 'Mode Lokal'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                disabled={signingIn}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>
                  {signingIn ? 'Menghubungkan...' : 'Masuk Google (Cloud)'}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main 2-Choice Portal Hub */}
      <main className="flex-1 flex items-center justify-center px-5 lg:px-10 py-8">
        <div className="max-w-6xl w-full space-y-6">
          {/* Auth Error Alert */}
          {authError && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start justify-between gap-3 text-xs text-red-800">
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

          {/* Sync Status Bar */}
          {isCloudMode ? (
            isAdmin ? (
              <div className="space-y-2.5">
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>
                      Sinkronisasi Cloud Aktif — Semua input dan perubahan tersimpan ke 1 database bersama di seluruh perangkat yang terhubung.
                    </span>
                  </div>
                </div>
                {pendingRequestsCount > 0 && (
                  <div className="bg-amber-50 border border-amber-300 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-amber-900 leading-relaxed">
                      <span className="font-bold">
                        {pendingRequestsCount} permintaan akses tim masuk:
                      </span>{' '}
                      Ada anggota tim yang baru login dengan emailnya sendiri dan meminta akses 1 data bersama.
                    </div>
                    <button
                      type="button"
                      onClick={onOpenTaModal}
                      className="px-3.5 py-1.5 bg-amber-900 text-white text-xs font-semibold rounded-lg hover:bg-amber-800 transition-colors cursor-pointer shrink-0"
                    >
                      Terima di Kelola TA
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-amber-50 border border-amber-300 rounded-xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-amber-950 leading-relaxed max-w-2xl">
                  <span className="font-bold">
                    {requestPending
                      ? 'Permintaan Akses Terkirim:'
                      : 'Login Berhasil — Menunggu Izin Tim:'}
                  </span>{' '}
                  {requestPending
                    ? 'Admin utama tinggal klik "Terima" di menu Kelola TA pada perangkatnya. Setelah disetujui, semua data tim akan langsung muncul otomatis di perangkat ini.'
                    : 'Klik "Minta Akses Tim ke Admin" agar email Anda langsung disetujui admin utama untuk melihat dan mengupdate 1 database yang sama.'}
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {onRequestAccess && (
                    <button
                      type="button"
                      disabled={requestPending || requestingAccess}
                      onClick={onRequestAccess}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                        requestPending
                          ? 'bg-emerald-100 text-emerald-900 border border-emerald-300 cursor-default'
                          : 'bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-60'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {requestingAccess
                          ? 'Mengirim...'
                          : requestPending
                            ? 'Menunggu ACC Admin'
                            : 'Minta Akses Tim ke Admin'}
                      </span>
                    </button>
                  )}
                  {user?.uid && (
                    <button
                      type="button"
                      onClick={handleCopyUid}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-amber-300 text-amber-900 text-xs font-mono font-semibold rounded-lg hover:bg-amber-100 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedUid ? 'Tersalin' : 'Salin ID'}</span>
                    </button>
                  )}
                </div>
              </div>
            )
          ) : (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-amber-900 leading-relaxed">
                <span className="font-bold">Mode Lokal (Perangkat Ini Saja):</span>{' '}
                Data saat ini hanya tersimpan di browser perangkat ini. Klik{' '}
                <span className="font-semibold">Masuk Google (Cloud)</span> dengan email masing-masing untuk menyatukan 1 data real-time di semua HP & laptop tim.
              </div>
              <button
                type="button"
                onClick={signInWithGoogle}
                disabled={signingIn}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-900 text-white text-xs font-semibold rounded-lg hover:bg-amber-800 disabled:opacity-60 cursor-pointer shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{signingIn ? 'Menghubungkan...' : 'Masuk Google (Cloud)'}</span>
              </button>
            </div>
          )}

          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 font-mono">
              {yearLabel} ·{' '}
              {isCloudMode
                ? 'Sinkronisasi Cloud Aktif'
                : `${taConfig.teamName} · Mode Lokal`}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Pilih Dashboard Data yang Ingin Dibuka
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Akses data penerimaan santri baru (PSB) maupun data seluruh santri aktif SMP IT dan SMA IT Ummul Quro Tasikmalaya dalam satu tautan.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Option 1: Data PSB */}
            <button
              type="button"
              onClick={() => onSelectPortal('psb')}
              className="group text-left bg-white border border-slate-200 hover:border-teal-600 rounded-2xl p-6 sm:p-7 transition-all hover:shadow-md flex flex-col justify-between gap-6 cursor-pointer"
            >
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 group-hover:bg-teal-700 group-hover:text-white transition-colors shrink-0">
                    <GraduationCap className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-mono font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-md">
                    MODUL 01 · PSB
                  </span>
                </div>

                <div className="space-y-2">
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900 group-hover:text-teal-800 transition-colors">
                    Lihat Data PSB SMP IT - SMA IT Ummul Quro Tasikmalaya
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Kelola pendaftar internal Kelas 9 ke SMA IT, pendaftar eksternal SMP & SMA, target kuota & sisa kurang, status pendaftaran (ragu/tes/mundur), serta kontak leads.
                  </p>
                </div>

                {/* Quick Preview Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                    <div className="text-[11px] font-semibold uppercase text-emerald-800">
                      Pendaftar Aktif
                    </div>
                    <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                      {loading ? '—' : psbActiveApplicants.length}
                    </div>
                    <div className="text-[11px] text-slate-600 font-mono tabular-nums mt-0.5">
                      {psbPutra}P · {psbPutri}Pi
                    </div>
                  </div>

                  <div className="bg-sky-50 border border-sky-200 rounded-lg p-3">
                    <div className="text-[11px] font-semibold uppercase text-sky-800">
                      Internal SMA
                    </div>
                    <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                      {loading ? '—' : psbInternal.length}
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      Kelas 9 → SMA
                    </div>
                  </div>

                  <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
                    <div className="text-[11px] font-semibold uppercase text-purple-800">
                      Eksternal
                    </div>
                    <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                      {loading ? '—' : psbEksSmp.length + psbEksSma.length}
                    </div>
                    <div className="text-[11px] text-slate-600 font-mono tabular-nums mt-0.5">
                      SMP {psbEksSmp.length} · SMA {psbEksSma.length}
                    </div>
                  </div>

                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                    <div className="text-[11px] font-semibold uppercase text-amber-800">
                      Kontak Leads
                    </div>
                    <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                      {loading ? '—' : leads.length}
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      Prospek Wali
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-sm font-bold text-teal-700 group-hover:text-teal-800">
                <span>Buka Dashboard PSB</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>

            {/* Option 2: Data Santri Aktif */}
            <button
              type="button"
              onClick={() => onSelectPortal('santri')}
              className="group text-left bg-white border border-slate-200 hover:border-sky-600 rounded-2xl p-6 sm:p-7 transition-all hover:shadow-md flex flex-col justify-between gap-6 cursor-pointer"
            >
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="w-12 h-12 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700 group-hover:bg-sky-700 group-hover:text-white transition-colors shrink-0">
                    <Users className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-mono font-semibold text-sky-800 bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-md">
                    MODUL 02 · SANTRI AKTIF
                  </span>
                </div>

                <div className="space-y-2">
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900 group-hover:text-sky-800 transition-colors">
                    Lihat Data Santri Aktif SMP IT - SMA IT Ummul Quro Tasikmalaya
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Pantau rekap jumlah santri aktif per jenjang (Kelas 7–12), sebaran Ikhwan & Akhwat, kelas & asrama, sebaran sekolah asal beserta alamatnya, serta profesi orang tua.
                  </p>
                </div>

                {/* Quick Preview Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                  <div className="bg-sky-50 border border-sky-200 rounded-lg p-3">
                    <div className="text-[11px] font-semibold uppercase text-sky-800">
                      Santri Aktif
                    </div>
                    <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                      {loading ? '—' : students.length}
                    </div>
                    <div className="text-[11px] text-slate-600 font-mono tabular-nums mt-0.5">
                      {santriIkhwan}P · {santriAkhwat}Pi
                    </div>
                  </div>

                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                    <div className="text-[11px] font-semibold uppercase text-emerald-800">
                      SMP IT (7–9)
                    </div>
                    <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                      {loading ? '—' : santriSmp.length}
                    </div>
                    <div className="text-[11px] text-slate-600 font-mono tabular-nums mt-0.5">
                      {santriSmp.filter((s) => s.gender === 'Putra').length}P ·{' '}
                      {santriSmp.filter((s) => s.gender === 'Putri').length}Pi
                    </div>
                  </div>

                  <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3">
                    <div className="text-[11px] font-semibold uppercase text-indigo-800">
                      SMA IT (10–12)
                    </div>
                    <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                      {loading ? '—' : santriSma.length}
                    </div>
                    <div className="text-[11px] text-slate-600 font-mono tabular-nums mt-0.5">
                      {santriSma.filter((s) => s.gender === 'Putra').length}P ·{' '}
                      {santriSma.filter((s) => s.gender === 'Putri').length}Pi
                    </div>
                  </div>

                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                    <div className="text-[11px] font-semibold uppercase text-amber-800">
                      Sekolah Asal
                    </div>
                    <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                      {loading ? '—' : uniqueOriginSchools}
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      Sekolah terdata
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-sm font-bold text-sky-700 group-hover:text-sky-800">
                <span>Buka Dashboard Santri Aktif</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
