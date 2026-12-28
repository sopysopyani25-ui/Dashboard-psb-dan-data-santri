import {
  ArrowLeft,
  Award,
  BarChart3,
  BookOpenCheck,
  GitBranch,
  GraduationCap,
  LayoutDashboard,
  Lock,
  LogOut,
  PhoneCall,
  School,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { ActiveView } from '../types/psb';
import { AlumniActiveTab, SantriActiveTab } from '../types/santri';
import { useAuth } from '../contexts/AuthContext';

interface SidebarProps {
  activePortal: 'psb' | 'santri' | 'alumni';
  activeView: ActiveView;
  santriTab: SantriActiveTab;
  alumniTab: AlumniActiveTab;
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
    siblingProspectsCount?: number;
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
  const { user, isAdmin, isAdmisiDefault, isViewer, logout } = useAuth();

  const psbNavItems: Array<{
    id: ActiveView;
    label: string;
    count?: number;
    Icon: typeof LayoutDashboard;
  }> = [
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
    { id: 'tu_finance', label: 'Pembayaran Awal Tahun', Icon: Wallet },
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
    { id: 'analytics', label: 'Laporan & Analitik', Icon: BarChart3 },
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
              const isLockedTu = id === 'tu_finance' && !isAdmin;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={isLockedTu}
                  title={isLockedTu ? 'Akses khusus Admin' : undefined}
                  onClick={() => {
                    if (isLockedTu) return;
                    onNavigatePsb(id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    isLockedTu
                      ? 'text-slate-500 bg-slate-900/60 opacity-65 cursor-not-allowed'
                      : active
                        ? 'bg-teal-700 text-white cursor-pointer'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="min-w-0 text-left">
                      <span className="block truncate">{label}</span>
                      {isLockedTu && (
                        <span className="block text-[10px] font-normal text-slate-400 leading-tight">
                          Akses khusus Admin
                        </span>
                      )}
                    </span>
                  </span>
                  {isLockedTu ? (
                    <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  ) : (
                    <span className="inline-flex items-center gap-1.5 shrink-0">
                      {id === 'leads' &&
                        isAdmin &&
                        typeof psbCounts.siblingProspectsCount === 'number' &&
                        psbCounts.siblingProspectsCount > 0 && (
                          <span
                            title={`${psbCounts.siblingProspectsCount} prospek adik santri siap follow-up`}
                            className={`px-1.5 py-0.5 text-[10px] font-mono font-bold rounded ${
                              active
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                            }`}
                          >
                            +{psbCounts.siblingProspectsCount} Adik
                          </span>
                        )}
                      {typeof count === 'number' && (
                        <span
                          className={`font-mono text-xs tabular-nums ${
                            active ? 'text-teal-100' : 'text-slate-400'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </span>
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
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white truncate">
            {user?.displayName || 'Pengguna Google'}
          </div>
          <div className="text-xs text-slate-400 truncate">
            {user?.email || '-'} ·{' '}
            {isAdmisiDefault
              ? 'Admin Default'
              : isAdmin
                ? 'Mode Admin'
                : isViewer
                  ? 'Mode Hanya Baca'
                  : 'Terhubung'}
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 hover:text-white rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Keluar Akun Google</span>
        </button>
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
