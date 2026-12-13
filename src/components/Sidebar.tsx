import {
  ArrowLeft,
  Award,
  BarChart3,
  BookOpenCheck,
  GitBranch,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  PhoneCall,
  School,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { ActiveView } from '../types/psb';
import { AlumniActiveTab, SantriActiveTab } from '../types/santri';
import { useAuth } from '../contexts/AuthContext';

interface SidebarProps {
  activePortal: 'psb' | 'santri' | 'alumni';
  activeView: ActiveView;
  santriTab: SantriActiveTab;
  alumniTab: AlumniActiveTab;
  teamName: string;
  pendingRequestsCount?: number;
  onJoinWithPin?: (pin: string) => Promise<void>;
  onJoinWithTuPin?: (pin: string) => Promise<void>;
  onOpenTaModal?: () => void;
  onSwitchPortal: (portal: 'hub' | 'psb' | 'santri' | 'alumni') => void;
  onNavigatePsb: (view: ActiveView) => void;
  onNavigateSantri: (tab: SantriActiveTab) => void;
  onNavigateAlumni: (tab: AlumniActiveTab) => void;
  psbCounts: {
    totalApplicants: number;
    internalSma: number;
    externalAll: number;
    doubtOrWithdrawn: number;
    leadsTotal: number;
  };
  santriCounts: {
    totalAll: number;
    smp: number;
    sma: number;
  };
  alumniCounts: {
    total: number;
    sma: number;
    smp: number;
  };
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activePortal,
  activeView,
  santriTab,
  alumniTab,
  teamName,
  pendingRequestsCount = 0,
  onJoinWithPin,
  onJoinWithTuPin,
  onOpenTaModal,
  onSwitchPortal,
  onNavigatePsb,
  onNavigateSantri,
  onNavigateAlumni,
  psbCounts,
  santriCounts,
  alumniCounts,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const {
    user,
    authReady,
    isAdmin,
    isAdmisiDefault,
    hasTeamAccess,
    hasTuAccess,
    signingIn,
    signInWithGoogle,
    logout,
  } = useAuth();
  const [pinInput, setPinInput] = useState('');
  const [pinMode, setPinMode] = useState<'team' | 'tu'>('team');
  const [pinError, setPinError] = useState<string | null>(null);
  const [verifyingPin, setVerifyingPin] = useState(false);
  const isCloudUser = Boolean(user && user.emailVerified);
  const isCloudMode = Boolean(authReady && isCloudUser);
  const isPureTuUser = isCloudMode && !hasTeamAccess && hasTuAccess;

  const psbNavItems: Array<{
    id: ActiveView;
    label: string;
    count?: number;
    Icon: typeof LayoutDashboard;
  }> = isPureTuUser
    ? [{ id: 'tu_finance', label: 'Keuangan Awal Tahun', Icon: Wallet }]
    : [
        { id: 'overview', label: 'Ringkasan PSB', Icon: LayoutDashboard },
        {
          id: 'internal',
          label: 'Internal SMP → SMA',
          count: psbCounts.internalSma,
          Icon: GraduationCap,
        },
        {
          id: 'external',
          label: 'Eksternal SMP & SMA',
          count: psbCounts.externalAll,
          Icon: Users,
        },
        {
          id: 'pipeline',
          label: 'Tahap Status Pendaftaran',
          count: psbCounts.doubtOrWithdrawn,
          Icon: GitBranch,
        },
        {
          id: 'leads',
          label: 'Kontak Leads',
          count: psbCounts.leadsTotal,
          Icon: PhoneCall,
        },
        { id: 'tu_finance', label: 'Keuangan Awal Tahun', Icon: Wallet },
        { id: 'analytics', label: 'Laporan & Analitik', Icon: BarChart3 },
      ];

  const santriNavItems: Array<{
    id: SantriActiveTab;
    label: string;
    count?: number;
    Icon: typeof LayoutDashboard;
  }> = [
    { id: 'overview', label: 'Ringkasan Santri', Icon: LayoutDashboard },
    {
      id: 'smp',
      label: 'Santri SMP IT (7–9)',
      count: santriCounts.smp,
      Icon: School,
    },
    {
      id: 'sma',
      label: 'Santri SMA IT (10–12)',
      count: santriCounts.sma,
      Icon: GraduationCap,
    },
    {
      id: 'all',
      label: 'Semua Data Santri',
      count: santriCounts.totalAll,
      Icon: Users,
    },
  ];

  const alumniNavItems: Array<{
    id: AlumniActiveTab;
    label: string;
    count?: number;
    Icon: typeof LayoutDashboard;
  }> = [
    {
      id: 'all',
      label: 'Semua Data Alumni',
      count: alumniCounts.total,
      Icon: Award,
    },
    {
      id: 'sma',
      label: 'Alumni SMA IT',
      count: alumniCounts.sma,
      Icon: GraduationCap,
    },
    {
      id: 'smp',
      label: 'Lulusan SMP IT',
      count: alumniCounts.smp,
      Icon: School,
    },
  ];

  const content = (
    <div className="h-full flex flex-col justify-between bg-slate-900 text-slate-100 w-64 shrink-0">
      <div className="p-5 space-y-5">
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                activePortal === 'psb'
                  ? 'bg-teal-600'
                  : activePortal === 'santri'
                    ? 'bg-sky-600'
                    : 'bg-amber-600'
              }`}
            >
              <BookOpenCheck className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">
                Ummul Quro
              </div>
              <div className="text-xs text-slate-400 truncate">
                SMP IT · SMA IT Tasikmalaya
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md"
            aria-label="Tutup menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Back to 3-Choice Hub + Direct Portal Switch */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              onSwitchPortal('hub');
              onCloseMobile();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-300 bg-slate-800/80 hover:bg-slate-800 hover:text-white rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Pilihan 3 Dashboard</span>
          </button>

          <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => {
                onSwitchPortal('psb');
                onCloseMobile();
              }}
              className={`py-1.5 px-2.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activePortal === 'psb'
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              PSB
            </button>
            <button
              type="button"
              onClick={() => {
                onSwitchPortal('santri');
                onCloseMobile();
              }}
              className={`flex-1 py-1.5 px-1.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activePortal === 'santri'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Santri Aktif
            </button>
            <button
              type="button"
              onClick={() => {
                onSwitchPortal('alumni');
                onCloseMobile();
              }}
              className={`flex-1 py-1.5 px-1.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activePortal === 'alumni'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Data Alumni
            </button>
          </div>
        </div>

        {/* Portal Navigation Items */}
        {activePortal === 'psb' ? (
          <nav className="space-y-1" aria-label="Menu Utama PSB">
            {psbNavItems.map(({ id, label, count, Icon }) => {
              const active = activeView === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onNavigatePsb(id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{label}</span>
                  </span>
                  {id === 'tu_finance' && isCloudMode && !hasTuAccess ? (
                    <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  ) : (
                    typeof count === 'number' && (
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          active ? 'text-teal-100' : 'text-slate-400'
                        }`}
                      >
                        {count}
                      </span>
                    )
                  )}
                </button>
              );
            })}
          </nav>
        ) : activePortal === 'santri' ? (
          <nav className="space-y-1" aria-label="Menu Utama Santri Aktif">
            {santriNavItems.map(({ id, label, count, Icon }) => {
              const active = santriTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onNavigateSantri(id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-sky-700 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{label}</span>
                  </span>
                  {typeof count === 'number' && (
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        active ? 'text-sky-100' : 'text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        ) : (
          <nav className="space-y-1" aria-label="Menu Utama Data Alumni">
            {alumniNavItems.map(({ id, label, count, Icon }) => {
              const active = alumniTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onNavigateAlumni(id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{label}</span>
                  </span>
                  {typeof count === 'number' && (
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        active ? 'text-amber-100' : 'text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}
      </div>

      <div className="p-4 border-t border-slate-800 space-y-2.5">
        {isCloudUser ? (
          <>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {user?.displayName || 'Panitia Sekolah'}
              </div>
              <div className="text-xs text-slate-400 truncate">
                {user?.email || '-'} ·{' '}
                {!authReady
                  ? 'Memeriksa akses...'
                  : isAdmisiDefault
                    ? 'Admisi Default'
                    : isAdmin
                      ? 'Admin (Non-TU)'
                      : hasTeamAccess && hasTuAccess
                        ? 'Tim PSB & TU'
                        : hasTuAccess
                          ? 'Tim TU Aktif'
                          : hasTeamAccess
                            ? 'Tim Aktif'
                            : 'Belum Verifikasi'}
              </div>
            </div>
            {isCloudMode &&
              ((!hasTeamAccess && (onJoinWithPin || onJoinWithTuPin)) ||
                (!isAdmin && !hasTuAccess && onJoinWithTuPin)) && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setPinError(null);
                    setVerifyingPin(true);
                    try {
                      const effectiveMode = hasTeamAccess ? 'tu' : pinMode;
                      if (effectiveMode === 'tu' && onJoinWithTuPin) {
                        await onJoinWithTuPin(pinInput);
                      } else if (onJoinWithPin) {
                        await onJoinWithPin(pinInput);
                      }
                      setPinInput('');
                    } catch (err) {
                      setPinError(
                        err instanceof Error ? err.message : 'PIN salah.'
                      );
                    } finally {
                      setVerifyingPin(false);
                    }
                  }}
                  className="space-y-1.5"
                >
                  {!hasTeamAccess && !hasTuAccess && onJoinWithPin && onJoinWithTuPin && (
                    <div className="grid grid-cols-2 gap-1 bg-slate-800 p-0.5 rounded-md">
                      <button
                        type="button"
                        onClick={() => {
                          setPinMode('team');
                          setPinError(null);
                        }}
                        className={`py-1 text-[10px] font-semibold rounded cursor-pointer ${
                          pinMode === 'team'
                            ? 'bg-slate-700 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        PIN Panitia
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPinMode('tu');
                          setPinError(null);
                        }}
                        className={`py-1 text-[10px] font-semibold rounded cursor-pointer ${
                          pinMode === 'tu'
                            ? 'bg-teal-700 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        PIN Tim TU
                      </button>
                    </div>
                  )}
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder={
                        hasTeamAccess || pinMode === 'tu'
                          ? 'Kode PIN Tim TU...'
                          : 'Kode PIN Tim...'
                      }
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-slate-800 border border-slate-700 text-white rounded-md focus:outline-none focus:border-teal-500"
                    />
                    <button
                      type="submit"
                      disabled={verifyingPin || pinInput.trim().length < 4}
                      className="px-2.5 py-1.5 bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold rounded-md cursor-pointer shrink-0"
                      title={
                        hasTeamAccess || pinMode === 'tu'
                          ? 'Verifikasi PIN Tim TU'
                          : 'Verifikasi Kode PIN Tim'
                      }
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {pinError && (
                    <div className="text-[11px] text-red-300 leading-snug">
                      {pinError}
                    </div>
                  )}
                </form>
              )}
            {isAdmin && pendingRequestsCount > 0 && onOpenTaModal && (
              <button
                type="button"
                onClick={() => {
                  onOpenTaModal();
                  onCloseMobile();
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded-lg transition-colors cursor-pointer"
              >
                <span>Permintaan Akses</span>
                <span className="font-mono font-bold bg-amber-900/40 px-1.5 py-0.5 rounded">
                  {pendingRequestsCount}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 hover:text-white rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar ke Mode Lokal</span>
            </button>
          </>
        ) : (
          <>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {teamName || 'Tim Ummul Quro'}
              </div>
              <div className="text-xs text-slate-400 leading-snug mt-0.5">
                Mode Lokal · Tersimpan di browser
              </div>
            </div>
            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={signingIn}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-600 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{signingIn ? 'Menghubungkan...' : 'Masuk Google (Cloud)'}</span>
            </button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block h-screen sticky top-0 shrink-0">
        {content}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
