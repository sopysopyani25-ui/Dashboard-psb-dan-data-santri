import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarRange,
  Check,
  Info,
  Menu,
  Plus,
  RefreshCw,
  Settings,
  UserPlus,
} from 'lucide-react';
import { AcademicYearModal } from './components/AcademicYearModal';
import { AlumniFormModal } from './components/AlumniFormModal';
import { AlumniView } from './components/AlumniView';
import { AnalyticsView } from './components/AnalyticsView';
import { ApplicantFormModal } from './components/ApplicantFormModal';
import { ApplicantsTableView } from './components/ApplicantsTableView';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GradePromotionModal } from './components/GradePromotionModal';
import { LeadFormModal } from './components/LeadFormModal';
import { LeadsView } from './components/LeadsView';
import {
  loadMasukBasis,
  MASUK_BASIS_STORAGE_KEY,
  MasukBasis,
  OverviewView,
} from './components/OverviewView';
import { PipelineView } from './components/PipelineView';
import { PortalHub } from './components/PortalHub';
import { SantriFormModal } from './components/SantriFormModal';
import { SantriOverviewView } from './components/SantriOverviewView';
import { SantriTableView } from './components/SantriTableView';
import { Sidebar } from './components/Sidebar';
import { StatusReasonModal } from './components/StatusReasonModal';
import { TuFinanceView } from './components/TuFinanceView';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { formatFirestoreErrorForUi } from './firebase';
import {
  AcademicYearConfig,
  getPairedSantriYear,
  hasSavedAcademicYearConfig,
  isPairedCyclePsbYear,
  loadAcademicYearConfig,
  saveAcademicYearConfig,
  shiftAcademicYear,
  sortAcademicYears,
} from './services/academicYearService';
import {
  addCloudAdminEmail,
  addCloudAdminMember,
  approveCloudAccessRequest,
  CloudAccessRequest,
  CloudAdminEmail,
  CloudAdminMember,
  CloudTeamMember,
  CloudTeamPinInfo,
  CloudTuMember,
  CloudTuPinInfo,
  deleteTeamPinSecret,
  deleteTuPinSecret,
  joinWithTeamPin,
  joinWithTuPin,
  rejectCloudAccessRequest,
  removeCloudAdminEmail,
  removeCloudAdminMember,
  removeCloudTeamMember,
  removeCloudTuMember,
  requestCloudTeamAccess,
  saveCloudTuTariffs,
  saveCloudWorkspaceSettings,
  saveTeamPinSecret,
  saveTuPinSecret,
  subscribeCloudAccessRequests,
  subscribeCloudAdminEmails,
  subscribeCloudAdmins,
  subscribeCloudTeamMembers,
  subscribeCloudTuMembers,
  subscribeCloudWorkspaceSettings,
  subscribeOwnAccessRequest,
  subscribeTeamPinSecret,
  subscribeTuPinSecret,
} from './services/cloudWorkspaceService';
import {
  createLocalApplicant,
  createLocalLead,
  deleteLocalApplicant,
  deleteLocalLead,
  ensureInitialLocalSeed,
  exportLocalBackupJson,
  importLocalBackupJson,
  loadLocalData,
  markLocalLeadConverted,
  updateLocalApplicant,
  updateLocalApplicantAnnualFeePayments,
  updateLocalApplicantPaymentStatus,
  updateLocalApplicantReRegistrationDocs,
  updateLocalApplicantStatus,
  updateLocalLead,
} from './services/localPsbService';
import {
  createLocalActiveStudent,
  createLocalAlumni,
  deleteLocalActiveStudent,
  deleteLocalAlumni,
  ensureInitialSantriSeed,
  executeLocalPromotionAndImport,
  loadLocalActiveStudents,
  loadLocalAlumni,
  rollbackLocalPromotionAndImport,
  updateLocalActiveStudent,
  updateLocalAlumni,
} from './services/localSantriService';
import {
  createApplicant,
  createLead,
  deleteApplicant,
  deleteLead,
  markLeadConverted,
  migrateCloudPsbPromoAndInfoDetail,
  subscribeApplicants,
  subscribeLeads,
  updateApplicant,
  updateApplicantAnnualFeePayments,
  updateApplicantPaymentStatus,
  updateApplicantReRegistrationDocs,
  updateApplicantStatus,
  updateLead,
} from './services/psbService';
import {
  createActiveStudent,
  createAlumni,
  deleteActiveStudent,
  deleteAlumni,
  executeCloudPromotionAndImport,
  rollbackCloudPromotionAndImport,
  subscribeActiveStudents,
  subscribeAlumni,
  updateActiveStudent,
  updateAlumni,
} from './services/santriService';
import {
  loadTuTariffs,
  TuTariffConfig,
  UnitTariffs,
  updateTuTariffsForYear,
} from './services/tuFinanceService';
import {
  ActiveView,
  AnnualFeePaymentEntry,
  Applicant,
  ApplicantFormInput,
  DEFAULT_ACADEMIC_YEAR,
  DEFAULT_PROMO_BENEFIT,
  getDefaultPromoBenefitForName,
  InternalDiscountScheme,
  Lead,
  LeadCategory,
  LeadFormInput,
  normalizePromoName,
  PaymentStatus,
  RegistrationStatus,
  RegistrationTrack,
  ReRegistrationDocs,
  TargetLevel,
} from './types/psb';
import {
  ActiveStudent,
  ActiveStudentFormInput,
  Alumni,
  AlumniActiveTab,
  AlumniFormInput,
  SantriActiveTab,
} from './types/santri';
import {
  clearLastPromotionRollback,
  loadLastPromotionRollback,
  PromotionPlan,
  PromotionRollbackRecord,
  saveLastPromotionRollback,
} from './utils/promotionPlanner';

type PortalMode = 'hub' | 'psb' | 'santri' | 'alumni';

const PSB_VIEW_TITLES: Record<ActiveView, string> = {
  overview: 'Ringkasan Penerimaan Santri Baru (PSB)',
  internal: 'Pendaftar Internal SMP IT (Kelas 9 Putra & Putri) → SMA IT',
  external: 'Pendaftar Eksternal SMP IT & SMA IT',
  pipeline: 'Tahap Status Pendaftaran',
  leads: 'Manajemen Kontak Leads PSB',
  tu_finance: 'Keuangan Awal Tahun (TU)',
  analytics: 'Laporan & Analitik PSB',
};

const SANTRI_VIEW_TITLES: Record<SantriActiveTab, string> = {
  overview: 'Ringkasan Santri Aktif SMP IT & SMA IT',
  smp: 'Data Santri Aktif SMP IT (Kelas 7–9)',
  sma: 'Data Santri Aktif SMA IT (Kelas 10–12)',
  all: 'Seluruh Data Santri SMP IT & SMA IT',
};

const ALUMNI_VIEW_TITLES: Record<AlumniActiveTab, string> = {
  all: 'Seluruh Data Alumni SMA IT & Lulusan SMP IT',
  sma: 'Data Alumni SMA IT',
  smp: 'Data Lulusan SMP IT',
};

function readPortalFromUrl(): PortalMode {
  try {
    const param = new URLSearchParams(window.location.search).get('portal');
    if (param === 'psb' || param === 'santri' || param === 'alumni') {
      return param;
    }
  } catch {
    // ignore URL parse error
  }
  return 'hub';
}

function DashboardShell() {
  const {
    user,
    authReady,
    isAdmin,
    isAdmisiDefault,
    hasTeamAccess,
    hasTuAccess,
    authError,
    markPinStale,
    markTuPinStale,
  } = useAuth();
  const [activePortal, setActivePortal] = useState<PortalMode>(() =>
    readPortalFromUrl()
  );
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [santriTab, setSantriTab] = useState<SantriActiveTab>('overview');
  const [alumniTab, setAlumniTab] = useState<AlumniActiveTab>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [taConfig, setTaConfig] = useState<AcademicYearConfig>(() =>
    loadAcademicYearConfig()
  );
  const [tuTariffs, setTuTariffs] = useState<TuTariffConfig>(() =>
    loadTuTariffs()
  );
  const [taModalOpen, setTaModalOpen] = useState(false);
  const [quotaVersion, setQuotaVersion] = useState(0);
  const [masukBasis, setMasukBasis] = useState<MasukBasis>(loadMasukBasis);
  const [statusInfoOpen, setStatusInfoOpen] = useState(false);
  const [basisSettingsOpen, setBasisSettingsOpen] = useState(false);
  const statusInfoRef = useRef<HTMLDivElement>(null);
  const basisSettingsRef = useRef<HTMLDivElement>(null);
  const [cloudAdmins, setCloudAdmins] = useState<CloudAdminMember[]>([]);
  const [cloudAdminEmails, setCloudAdminEmails] = useState<CloudAdminEmail[]>(
    []
  );
  const [cloudRequests, setCloudRequests] = useState<CloudAccessRequest[]>([]);
  const [teamPinInfo, setTeamPinInfo] = useState<CloudTeamPinInfo | null>(null);
  const [cloudTeamMembers, setCloudTeamMembers] = useState<CloudTeamMember[]>(
    []
  );
  const [tuPinInfo, setTuPinInfo] = useState<CloudTuPinInfo | null>(null);
  const [cloudTuMembers, setCloudTuMembers] = useState<CloudTuMember[]>([]);
  const [ownRequestPending, setOwnRequestPending] = useState(false);
  const [requestingAccess, setRequestingAccess] = useState(false);

  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [students, setStudents] = useState<ActiveStudent[]>([]);
  const [alumni, setAlumni] = useState<Alumni[]>([]);
  const [santriYearOverride, setSantriYearOverride] = useState<string>('AUTO');
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  // Applicant Modal State
  const [applicantModalOpen, setApplicantModalOpen] = useState(false);
  const [editingApplicant, setEditingApplicant] = useState<Applicant | null>(null);
  const [applicantInitialValues, setApplicantInitialValues] = useState<
    Partial<ApplicantFormInput> | undefined
  >(undefined);
  const [convertingLeadId, setConvertingLeadId] = useState<string | null>(null);

  // Status Modal State
  const [statusTarget, setStatusTarget] = useState<Applicant | null>(null);

  // Lead Modal State
  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [defaultLeadCategory, setDefaultLeadCategory] = useState<
    LeadCategory | undefined
  >(undefined);

  // Active Student Modal State
  const [santriModalOpen, setSantriModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<ActiveStudent | null>(null);
  const [defaultStudentUnit, setDefaultStudentUnit] = useState<TargetLevel>('SMP IT');

  // Alumni & Grade Promotion Modal State
  const [alumniModalOpen, setAlumniModalOpen] = useState(false);
  const [editingAlumni, setEditingAlumni] = useState<Alumni | null>(null);
  const [promotionModalOpen, setPromotionModalOpen] = useState(false);

  // Delete Modal State
  const [deleteTarget, setDeleteTarget] = useState<
    | { type: 'applicant'; item: Applicant }
    | { type: 'lead'; item: Lead }
    | { type: 'student'; item: ActiveStudent }
    | { type: 'alumni'; item: Alumni }
    | null
  >(null);

  const uid = user?.uid;
  const emailVerified = Boolean(user?.emailVerified);
  const isCloudMode = Boolean(authReady && uid && emailVerified);
  const canManagePromotion = !isCloudMode || isAdmin;
  const [lastPromotionRollback, setLastPromotionRollback] =
    useState<PromotionRollbackRecord | null>(() =>
      loadLastPromotionRollback('local')
    );
  const migratedSessionKeyRef = useRef<string>('');
  const hasUserSelectedTaRef = useRef<boolean>(hasSavedAcademicYearConfig());

  useEffect(() => {
    setLastPromotionRollback(
      loadLastPromotionRollback(isCloudMode ? 'cloud' : 'local')
    );
  }, [isCloudMode, promotionModalOpen]);

  const switchPortal = (portal: PortalMode) => {
    if (portal === 'psb' && isCloudMode && !hasTeamAccess && hasTuAccess) {
      setActiveView('tu_finance');
    }
    setActivePortal(portal);
    try {
      const url = new URL(window.location.href);
      if (portal === 'hub') {
        url.searchParams.delete('portal');
      } else {
        url.searchParams.set('portal', portal);
      }
      window.history.pushState({ portal }, '', url.toString());
    } catch {
      // ignore history errors inside sandboxed iframes
    }
  };

  useEffect(() => {
    if (isCloudMode && !hasTeamAccess && hasTuAccess) {
      setActiveView('tu_finance');
    }
  }, [isCloudMode, hasTeamAccess, hasTuAccess]);

  useEffect(() => {
    const onPopState = () => {
      setActivePortal(readPortalFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!statusInfoOpen && !basisSettingsOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        statusInfoOpen &&
        statusInfoRef.current &&
        !statusInfoRef.current.contains(target)
      ) {
        setStatusInfoOpen(false);
      }
      if (
        basisSettingsOpen &&
        basisSettingsRef.current &&
        !basisSettingsRef.current.contains(target)
      ) {
        setBasisSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [statusInfoOpen, basisSettingsOpen]);

  const handleChangeMasukBasis = (next: MasukBasis) => {
    setMasukBasis(next);
    try {
      localStorage.setItem(MASUK_BASIS_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    setBasisSettingsOpen(false);
  };

  const refreshLocalState = () => {
    const local = loadLocalData();
    setApplicants(local.applicants);
    setLeads(local.leads);
    setStudents(loadLocalActiveStudents());
    setAlumni(loadLocalAlumni());
  };

  useEffect(() => {
    if (!authReady) {
      return;
    }

    if (!isCloudMode || !uid) {
      ensureInitialLocalSeed();
      ensureInitialSantriSeed();
      refreshLocalState();
      setDataError(null);
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    setDataError(null);

    let applicantsLoaded = false;
    let leadsLoaded = false;
    let studentsLoaded = false;

    const checkLoaded = () => {
      if (applicantsLoaded && leadsLoaded && studentsLoaded) {
        setLoadingData(false);
      }
    };

    const handleSubscriptionError = (err: Error) => {
      const msg = err.message.toLowerCase();
      if (msg.includes('permission') || msg.includes('insufficient')) {
        if (!isAdmin && hasTeamAccess) {
          markPinStale();
          setDataError(
            'Kode PIN Tim telah diganti oleh admin. Masukkan Kode PIN terbaru untuk menyinkronkan data kembali.'
          );
        } else if (!isAdmisiDefault && hasTuAccess) {
          markTuPinStale();
          setDataError(
            'Kode PIN Tim TU telah diganti oleh Admisi Default. Masukkan PIN Tim TU terbaru untuk mengakses Keuangan Awal Tahun.'
          );
        } else {
          setDataError(err.message);
        }
      } else {
        setDataError(err.message);
      }
      setLoadingData(false);
    };

    const hasPsbReadAccess = hasTeamAccess || hasTuAccess;
    const migrationSessionKey = `${uid}_${hasTeamAccess ? 'team' : hasTuAccess ? 'tu' : 'self'}`;
    if (migratedSessionKeyRef.current !== migrationSessionKey) {
      migratedSessionKeyRef.current = migrationSessionKey;
      migrateCloudPsbPromoAndInfoDetail(uid, hasTeamAccess).catch(() => {});
    }

    const unsubApplicants = subscribeApplicants(
      uid,
      hasPsbReadAccess,
      (rows) => {
        setApplicants(rows);
        applicantsLoaded = true;
        checkLoaded();
      },
      handleSubscriptionError
    );

    const unsubLeads = subscribeLeads(
      uid,
      hasTeamAccess,
      (rows) => {
        setLeads(rows);
        leadsLoaded = true;
        checkLoaded();
      },
      handleSubscriptionError
    );

    const unsubStudents = subscribeActiveStudents(
      uid,
      hasTeamAccess,
      (rows) => {
        setStudents(rows);
        studentsLoaded = true;
        checkLoaded();
      },
      handleSubscriptionError
    );

    const unsubAlumni = subscribeAlumni(
      uid,
      hasTeamAccess,
      (rows) => {
        setAlumni(rows);
      },
      () => {
        // Non-fatal if alumni rules or initial index are still syncing
      }
    );

    const unsubSettings = subscribeCloudWorkspaceSettings(
      (remoteTa, _quotas, remoteTariffs) => {
        setTaConfig(remoteTa);
        setTuTariffs(remoteTariffs);
        setQuotaVersion((v) => v + 1);
      }
    );

    const unsubAdmins = isAdmin
      ? subscribeCloudAdmins((members) => setCloudAdmins(members))
      : () => {
          setCloudAdmins([]);
        };

    const unsubAdminEmails = isAdmin
      ? subscribeCloudAdminEmails((emails) => setCloudAdminEmails(emails))
      : () => {
          setCloudAdminEmails([]);
        };

    const unsubTeamPin = isAdmin
      ? subscribeTeamPinSecret((info) => setTeamPinInfo(info))
      : () => {
          setTeamPinInfo(null);
        };

    const unsubTeamMembers = isAdmin
      ? subscribeCloudTeamMembers((members) => setCloudTeamMembers(members))
      : () => {
          setCloudTeamMembers([]);
        };

    const unsubTuPin = isAdmisiDefault
      ? subscribeTuPinSecret((info) => setTuPinInfo(info))
      : () => {
          setTuPinInfo(null);
        };

    const unsubTuMembers = isAdmisiDefault
      ? subscribeCloudTuMembers((members) => setCloudTuMembers(members))
      : () => {
          setCloudTuMembers([]);
        };

    const unsubRequests = isAdmin
      ? subscribeCloudAccessRequests((reqs) => setCloudRequests(reqs))
      : subscribeOwnAccessRequest(uid, (pending) => {
          setOwnRequestPending(pending);
        });

    return () => {
      unsubApplicants();
      unsubLeads();
      unsubStudents();
      unsubAlumni();
      unsubSettings();
      unsubAdmins();
      unsubAdminEmails();
      unsubTeamPin();
      unsubTeamMembers();
      unsubTuPin();
      unsubTuMembers();
      unsubRequests();
    };
  }, [authReady, isCloudMode, uid, isAdmin, isAdmisiDefault, hasTeamAccess, hasTuAccess]);

  // Combine configured years with any years found in records & paired Santri TA (-1 from 2027/2028+)
  const availableYears = useMemo(() => {
    const dataYears = [
      ...applicants.map((a) => a.academicYear),
      ...leads.map((l) => l.academicYear),
      ...students.map((s) => s.academicYear),
      ...(taConfig.activeYear !== 'ALL' &&
      isPairedCyclePsbYear(taConfig.activeYear)
        ? [shiftAcademicYear(taConfig.activeYear, -1)]
        : []),
    ];
    return sortAcademicYears([...taConfig.years, ...dataYears]);
  }, [taConfig.years, taConfig.activeYear, applicants, leads, students]);

  // PSB 2027/2028+ runs +1 year ahead of Santri Aktif 2026/2027+; 2025/2026-2026/2027 PSB are standalone basis data
  const pairedSantriYear = useMemo(
    () => getPairedSantriYear(taConfig.activeYear),
    [taConfig.activeYear]
  );

  const santriEffectiveYear =
    santriYearOverride === 'AUTO' ? pairedSantriYear : santriYearOverride;

  // Filter PSB and Active Students by selected TA (PSB) and paired TA (Santri Aktif)
  const scopedApplicants = useMemo(() => {
    if (taConfig.activeYear === 'ALL') return applicants;
    return applicants.filter((a) => a.academicYear === taConfig.activeYear);
  }, [applicants, taConfig.activeYear]);

  const scopedLeads = useMemo(() => {
    if (taConfig.activeYear === 'ALL') return leads;
    return leads.filter((l) => l.academicYear === taConfig.activeYear);
  }, [leads, taConfig.activeYear]);

  const scopedStudents = useMemo(() => {
    if (santriEffectiveYear === 'ALL') return students;
    return students.filter((s) => s.academicYear === santriEffectiveYear);
  }, [students, santriEffectiveYear]);

  const defaultFormYear =
    taConfig.activeYear === 'ALL'
      ? availableYears[availableYears.length - 1] || DEFAULT_ACADEMIC_YEAR
      : taConfig.activeYear;

  const defaultSantriFormYear =
    santriEffectiveYear === 'ALL'
      ? pairedSantriYear === 'ALL'
        ? DEFAULT_ACADEMIC_YEAR
        : pairedSantriYear
      : santriEffectiveYear;

  // Summary counts per Academic Year for dropdown clarity and empty-TA detection
  const yearApplicantCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of applicants) {
      counts[a.academicYear] = (counts[a.academicYear] || 0) + 1;
    }
    return counts;
  }, [applicants]);

  const otherYearSummaries = useMemo(() => {
    if (taConfig.activeYear === 'ALL') return [];
    const leadCounts: Record<string, number> = {};
    for (const l of leads) {
      leadCounts[l.academicYear] = (leadCounts[l.academicYear] || 0) + 1;
    }
    return availableYears
      .filter((yr) => yr !== taConfig.activeYear)
      .map((yr) => ({
        year: yr,
        applicantCount: yearApplicantCounts[yr] || 0,
        leadCount: leadCounts[yr] || 0,
      }))
      .filter((s) => s.applicantCount > 0 || s.leadCount > 0);
  }, [availableYears, taConfig.activeYear, yearApplicantCounts, leads]);

  // If this device has never picked a TA manually and the default TA has 0 records
  // while another TA already has data, automatically show the latest TA with data.
  useEffect(() => {
    if (loadingData || hasUserSelectedTaRef.current) return;
    if (taConfig.activeYear === 'ALL') return;
    const currentHasData =
      (yearApplicantCounts[taConfig.activeYear] || 0) > 0 ||
      leads.some((l) => l.academicYear === taConfig.activeYear);
    if (currentHasData) return;

    const yearsWithData = [...otherYearSummaries].reverse();
    if (yearsWithData.length > 0) {
      const targetYear = yearsWithData[0].year;
      hasUserSelectedTaRef.current = true;
      const saved = saveAcademicYearConfig({
        ...taConfig,
        activeYear: targetYear,
      });
      setTaConfig(saved);
    }
  }, [loadingData, taConfig, yearApplicantCounts, leads, otherYearSummaries]);

  const handleUpdateTaConfig = (next: AcademicYearConfig) => {
    hasUserSelectedTaRef.current = true;
    const saved = saveAcademicYearConfig(next);
    setTaConfig(saved);
    setSantriYearOverride('AUTO');
    if (isCloudMode && hasTeamAccess) {
      saveCloudWorkspaceSettings(saved).catch(() => {});
    }
  };

  const handleQuotaSaved = () => {
    if (isCloudMode && hasTeamAccess) {
      saveCloudWorkspaceSettings(taConfig).catch(() => {});
    }
  };

  const handleSaveTuTariffs = async (
    academicYear: string,
    nextUnitTariffs: UnitTariffs
  ) => {
    if (isCloudMode && !hasTuAccess) {
      throw new Error(
        'Hanya Tim TU terverifikasi PIN atau Admisi Default yang dapat menyimpan tarif dasar.'
      );
    }
    const nextConfig = updateTuTariffsForYear(
      tuTariffs,
      academicYear,
      nextUnitTariffs
    );
    setTuTariffs(nextConfig);
    if (isCloudMode && hasTuAccess) {
      await saveCloudTuTariffs(taConfig, nextConfig);
    }
  };

  const handleJoinWithTeamPin = async (pin: string) => {
    if (!isCloudMode || !user) return;
    setDataError(null);
    await joinWithTeamPin({
      uid: user.uid,
      email: user.email || 'tim@pesantren.id',
      name: user.displayName || user.email || 'Panitia Tim',
      pin,
    });
  };

  const handleJoinWithTuPin = async (pin: string) => {
    if (!isCloudMode || !user) return;
    setDataError(null);
    await joinWithTuPin({
      uid: user.uid,
      email: user.email || 'tu@pesantren.id',
      name: user.displayName || user.email || 'Petugas Tim TU',
      pin,
    });
  };

  const handleRequestTeamAccess = async () => {
    if (!isCloudMode || !user || isAdmin) return;
    setRequestingAccess(true);
    setDataError(null);
    try {
      await requestCloudTeamAccess({
        uid: user.uid,
        email: user.email || 'tim@pesantren.id',
        name: user.displayName || user.email || 'Panitia Tim',
      });
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Gagal mengirim permintaan akses.'
      );
    } finally {
      setRequestingAccess(false);
    }
  };

  // PSB Applicant Handlers
  const handleOpenNewApplicant = (track?: RegistrationTrack) => {
    setEditingApplicant(null);
    setConvertingLeadId(null);
    setApplicantInitialValues(
      track
        ? { track, academicYear: defaultFormYear }
        : { academicYear: defaultFormYear }
    );
    setApplicantModalOpen(true);
  };

  const handleOpenEditApplicant = (applicant: Applicant) => {
    setEditingApplicant(applicant);
    setConvertingLeadId(null);
    setApplicantInitialValues(undefined);
    setApplicantModalOpen(true);
  };

  const handleSaveApplicant = async (data: ApplicantFormInput) => {
    if (isCloudMode && user) {
      if (editingApplicant) {
        await updateApplicant(editingApplicant.id, data);
      } else {
        const newId = await createApplicant(
          data,
          user.uid,
          user.email || 'panitia@pesantren.id'
        );
        if (convertingLeadId) {
          await markLeadConverted(convertingLeadId, newId);
          setConvertingLeadId(null);
        }
      }
      return;
    }

    if (editingApplicant) {
      updateLocalApplicant(editingApplicant.id, data);
    } else {
      const newId = createLocalApplicant(data, taConfig.teamName);
      if (convertingLeadId) {
        markLocalLeadConverted(convertingLeadId, newId);
        setConvertingLeadId(null);
      }
    }
    refreshLocalState();
  };

  const handleSaveStatus = async (
    applicantId: string,
    payload: {
      status: RegistrationStatus;
      statusCategoryReason: string;
      statusReason: string;
      selectionSchedule: string;
      followUpNotes: string;
      paymentStatus?: PaymentStatus;
      registrationFeeAmount?: number;
      reRegistrationDocs?: ReRegistrationDocs;
    }
  ) => {
    if (isCloudMode) {
      await updateApplicantStatus(applicantId, payload);
      return;
    }
    updateLocalApplicantStatus(applicantId, payload);
    refreshLocalState();
  };

  const handleUpdateReRegistrationDocs = async (
    applicantId: string,
    docs: ReRegistrationDocs
  ) => {
    if (isCloudMode) {
      await updateApplicantReRegistrationDocs(applicantId, docs);
      return;
    }
    updateLocalApplicantReRegistrationDocs(applicantId, docs);
    refreshLocalState();
  };

  const handleChangePaymentStatus = async (
    applicant: Applicant,
    paymentStatus: PaymentStatus
  ) => {
    setDataError(null);
    try {
      if (isCloudMode) {
        await updateApplicantPaymentStatus(applicant.id, paymentStatus);
        return;
      }
      updateLocalApplicantPaymentStatus(applicant.id, paymentStatus);
      refreshLocalState();
    } catch (err) {
      setDataError(
        formatFirestoreErrorForUi(err, 'Gagal memperbarui status pembayaran.')
      );
    }
  };

  const handleSaveAnnualPayments = async (
    applicantId: string,
    payload: {
      annualFeePaidAmount: number;
      annualFeePayments: AnnualFeePaymentEntry[];
      paymentStatus: PaymentStatus;
      internalDiscountScheme?: InternalDiscountScheme;
      internalCustomDiscountAmount?: number;
    }
  ) => {
    if (isCloudMode) {
      if (!hasTuAccess) {
        throw new Error(
          'Hanya Tim TU terverifikasi PIN atau Admisi Default yang dapat mencatat pembayaran biaya awal tahun.'
        );
      }
      await updateApplicantAnnualFeePayments(applicantId, payload);
      return;
    }
    updateLocalApplicantAnnualFeePayments(applicantId, payload);
    refreshLocalState();
  };

  // PSB Lead Handlers
  const handleOpenNewLead = (category?: LeadCategory) => {
    setEditingLead(null);
    setDefaultLeadCategory(category);
    setLeadModalOpen(true);
  };

  const handleOpenEditLead = (lead: Lead) => {
    setEditingLead(lead);
    setDefaultLeadCategory(undefined);
    setLeadModalOpen(true);
  };

  const handleSaveLead = async (data: LeadFormInput) => {
    if (isCloudMode && user) {
      if (editingLead) {
        await updateLead(editingLead.id, data);
      } else {
        await createLead(data, user.uid, user.email || 'panitia@pesantren.id');
      }
      return;
    }

    if (editingLead) {
      updateLocalLead(editingLead.id, data);
    } else {
      createLocalLead(data, taConfig.teamName);
    }
    refreshLocalState();
  };

  const handleConvertLeadToApplicant = (lead: Lead) => {
    setEditingApplicant(null);
    setConvertingLeadId(lead.id);
    const convertedPromoName =
      normalizePromoName(lead.promoInterest) || 'Reguler / Tanpa Promo';
    setApplicantInitialValues({
      academicYear: lead.academicYear || defaultFormYear,
      fullName: lead.childName,
      gender: lead.childGender,
      track: lead.track,
      domicileCity: lead.domicileCity,
      originSchoolName: lead.originSchoolName,
      promoName: convertedPromoName,
      promoBenefit: getDefaultPromoBenefitForName(convertedPromoName),
      infoSource:
        lead.leadCategory === 'wali_santri_mendaftar_kembali' &&
        (!lead.infoSource || lead.infoSource === 'Saudara / Kerabat')
          ? 'Saudara Kandung Santri'
          : lead.infoSource || 'Media Sosial (IG / TikTok / YouTube)',
      infoSourceDetail: lead.infoSourceDetail || lead.existingSantriRef || '',
      parentName: lead.contactName,
      parentPhone: lead.phone,
      followUpNotes: lead.inquirySummary
        ? `Dikonversi dari Lead (${lead.inquirySummary})`
        : '',
      linkedLeadId: lead.id,
    });
    setApplicantModalOpen(true);
  };

  // Active Student Handlers
  const handleOpenNewStudent = (unitLevel: TargetLevel = 'SMP IT') => {
    setEditingStudent(null);
    setDefaultStudentUnit(unitLevel);
    setSantriModalOpen(true);
  };

  const handleOpenEditStudent = (student: ActiveStudent) => {
    setEditingStudent(student);
    setDefaultStudentUnit(student.unitLevel);
    setSantriModalOpen(true);
  };

  const handleSaveStudent = async (data: ActiveStudentFormInput) => {
    if (isCloudMode && user) {
      if (editingStudent) {
        await updateActiveStudent(editingStudent.id, data);
      } else {
        await createActiveStudent(
          data,
          user.uid,
          user.email || 'tu@ummulquro.sch.id'
        );
      }
      return;
    }

    if (editingStudent) {
      updateLocalActiveStudent(editingStudent.id, data);
    } else {
      createLocalActiveStudent(data, taConfig.teamName);
    }
    refreshLocalState();
  };

  // Alumni & Promotion Handlers
  const handleOpenNewAlumni = () => {
    setEditingAlumni(null);
    setAlumniModalOpen(true);
  };

  const handleOpenEditAlumni = (item: Alumni) => {
    setEditingAlumni(item);
    setAlumniModalOpen(true);
  };

  const handleSaveAlumni = async (data: AlumniFormInput) => {
    if (isCloudMode && user) {
      if (editingAlumni) {
        await updateAlumni(editingAlumni.id, data);
      } else {
        await createAlumni(
          data,
          user.uid,
          user.email || 'tu@ummulquro.sch.id'
        );
      }
      return;
    }

    if (editingAlumni) {
      updateLocalAlumni(editingAlumni.id, data);
    } else {
      createLocalAlumni(data, taConfig.teamName);
    }
    refreshLocalState();
  };

  const handleExecutePromotion = async (
    plan: PromotionPlan,
    meta: {
      sourceSantriYear: string;
      targetSantriYear: string;
      advancePsbYearTo: string | null;
    }
  ) => {
    if (isCloudMode && !isAdmin) {
      throw new Error('Hanya Admin yang dapat menjalankan proses kenaikan kelas.');
    }
    const previousActiveYear = taConfig.activeYear;

    const res =
      isCloudMode && user
        ? await executeCloudPromotionAndImport(
            plan,
            user.uid,
            user.email || 'tu@ummulquro.sch.id'
          )
        : executeLocalPromotionAndImport(plan, taConfig.teamName);

    if (!isCloudMode) {
      refreshLocalState();
    }

    if (res.createdStudentIds.length > 0 || res.createdAlumniIds.length > 0) {
      const record: PromotionRollbackRecord = {
        mode: isCloudMode ? 'cloud' : 'local',
        sourceYear: meta.sourceSantriYear,
        targetYear: meta.targetSantriYear,
        previousActiveYear,
        createdStudentIds: res.createdStudentIds,
        createdAlumniIds: res.createdAlumniIds,
        promotedCount: res.promotedCount,
        graduatedCount: res.graduatedCount,
        importedPsbCount: res.importedPsbCount,
        executedAtIso: new Date().toISOString(),
      };
      saveLastPromotionRollback(record);
      setLastPromotionRollback(record);
    }

    const extraYears = [meta.targetSantriYear];
    if (meta.advancePsbYearTo) {
      extraYears.push(meta.advancePsbYearTo);
    }

    const updatedConfig = saveAcademicYearConfig({
      ...taConfig,
      years: sortAcademicYears([...taConfig.years, ...extraYears]),
      activeYear: meta.advancePsbYearTo || taConfig.activeYear,
    });
    setTaConfig(updatedConfig);
    if (isCloudMode && hasTeamAccess) {
      saveCloudWorkspaceSettings(updatedConfig).catch(() => {});
    }

    if (meta.advancePsbYearTo) {
      setSantriYearOverride('AUTO');
    } else {
      setSantriYearOverride(meta.targetSantriYear);
    }

    return res;
  };

  const handleRollbackPromotion = async (record: PromotionRollbackRecord) => {
    if (isCloudMode && !isAdmin) {
      throw new Error('Hanya Admin yang dapat membatalkan kenaikan kelas.');
    }
    const res = isCloudMode
      ? await rollbackCloudPromotionAndImport(
          record.createdStudentIds,
          record.createdAlumniIds
        )
      : rollbackLocalPromotionAndImport(
          record.createdStudentIds,
          record.createdAlumniIds
        );

    if (!isCloudMode) {
      refreshLocalState();
    }

    if (
      record.previousActiveYear &&
      record.previousActiveYear !== taConfig.activeYear
    ) {
      const restoredConfig = saveAcademicYearConfig({
        ...taConfig,
        activeYear: record.previousActiveYear,
      });
      setTaConfig(restoredConfig);
      if (isCloudMode && hasTeamAccess) {
        saveCloudWorkspaceSettings(restoredConfig).catch(() => {});
      }
    }

    setSantriYearOverride('AUTO');
    clearLastPromotionRollback();
    setLastPromotionRollback(null);
    return res;
  };

  // Backup Export / Import
  const handleExportBackup = (yearFilter: string) => {
    const json = isCloudMode
      ? JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            academicYearFilter: yearFilter,
            applicants:
              yearFilter === 'ALL'
                ? applicants
                : applicants.filter((a) => a.academicYear === yearFilter),
            leads:
              yearFilter === 'ALL'
                ? leads
                : leads.filter((l) => l.academicYear === yearFilter),
          },
          null,
          2
        )
      : exportLocalBackupJson(yearFilter);

    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const suffix = yearFilter === 'ALL' ? 'semua-ta' : yearFilter.replace('/', '-');
    link.download = `backup-psb-${suffix}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (jsonText: string) => {
    const result = importLocalBackupJson(jsonText);
    if (result.yearsFound.length > 0) {
      handleUpdateTaConfig({
        ...taConfig,
        years: sortAcademicYears([...taConfig.years, ...result.yearsFound]),
      });
    }
    refreshLocalState();
    return result;
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (isCloudMode) {
      if (deleteTarget.type === 'applicant') {
        await deleteApplicant(deleteTarget.item.id);
      } else if (deleteTarget.type === 'lead') {
        await deleteLead(deleteTarget.item.id);
      } else if (deleteTarget.type === 'student') {
        await deleteActiveStudent(deleteTarget.item.id);
      } else {
        await deleteAlumni(deleteTarget.item.id);
      }
      return;
    }

    if (deleteTarget.type === 'applicant') {
      deleteLocalApplicant(deleteTarget.item.id);
    } else if (deleteTarget.type === 'lead') {
      deleteLocalLead(deleteTarget.item.id);
    } else if (deleteTarget.type === 'student') {
      deleteLocalActiveStudent(deleteTarget.item.id);
    } else {
      deleteLocalAlumni(deleteTarget.item.id);
    }
    refreshLocalState();
  };

  // Summary counts
  const internalCount = scopedApplicants.filter(
    (a) => a.track === 'internal_sma'
  ).length;
  const externalCount = scopedApplicants.filter(
    (a) => a.track !== 'internal_sma'
  ).length;
  const doubtOrWithdrawnCount = scopedApplicants.filter(
    (a) => a.status === 'ragu' || a.status === 'mengundurkan_diri'
  ).length;
  const countDiterimaOverview = scopedApplicants.filter(
    (a) => a.status === 'diterima'
  ).length;
  const countProsesAndDiterimaOverview = scopedApplicants.filter(
    (a) => a.status !== 'mengundurkan_diri' && a.status !== 'ragu'
  ).length;
  const countInternalRaguOverview = scopedApplicants.filter(
    (a) => a.track === 'internal_sma' && a.status === 'ragu'
  ).length;
  const countExternalRaguOverview = scopedApplicants.filter(
    (a) => a.track !== 'internal_sma' && a.status === 'ragu'
  ).length;
  const countRaguTotalOverview =
    countInternalRaguOverview + countExternalRaguOverview;
  const countMundurOverview = scopedApplicants.filter(
    (a) => a.status === 'mengundurkan_diri'
  ).length;

  const santriSmpCount = scopedStudents.filter(
    (s) => s.unitLevel === 'SMP IT'
  ).length;
  const santriSmaCount = scopedStudents.filter(
    (s) => s.unitLevel === 'SMA IT'
  ).length;
  const alumniSmaCount = alumni.filter((a) => a.unitLevel === 'SMA IT').length;
  const alumniSmpCount = alumni.filter((a) => a.unitLevel === 'SMP IT').length;

  return (
    <>
      {activePortal === 'hub' ? (
        <PortalHub
          applicants={scopedApplicants}
          leads={scopedLeads}
          students={scopedStudents}
          alumni={alumni}
          santriYear={santriEffectiveYear}
          taConfig={taConfig}
          availableYears={availableYears}
          yearRecordCounts={yearApplicantCounts}
          totalAllApplicantsCount={applicants.length}
          quotaVersion={quotaVersion}
          loading={loadingData}
          requestPending={ownRequestPending}
          requestingAccess={requestingAccess}
          pendingRequestsCount={cloudRequests.length}
          onJoinWithPin={handleJoinWithTeamPin}
          onJoinWithTuPin={handleJoinWithTuPin}
          onRequestAccess={handleRequestTeamAccess}
          onChangeActiveYear={(yr) =>
            handleUpdateTaConfig({ ...taConfig, activeYear: yr })
          }
          onOpenTaModal={() => setTaModalOpen(true)}
          onSelectPortal={(portal) => switchPortal(portal)}
        />
      ) : (
        <div className="min-h-screen bg-slate-50 flex">
          <Sidebar
            activePortal={activePortal}
            activeView={activeView}
            santriTab={santriTab}
            alumniTab={alumniTab}
            teamName={taConfig.teamName}
            pendingRequestsCount={cloudRequests.length}
            onJoinWithPin={handleJoinWithTeamPin}
            onJoinWithTuPin={handleJoinWithTuPin}
            onOpenTaModal={() => setTaModalOpen(true)}
            onSwitchPortal={switchPortal}
            onNavigatePsb={setActiveView}
            onNavigateSantri={setSantriTab}
            onNavigateAlumni={setAlumniTab}
            psbCounts={{
              totalApplicants: scopedApplicants.length,
              internalSma: internalCount,
              externalAll: externalCount,
              doubtOrWithdrawn: doubtOrWithdrawnCount,
              leadsTotal: scopedLeads.length,
            }}
            santriCounts={{
              totalAll: scopedStudents.length,
              smp: santriSmpCount,
              sma: santriSmaCount,
            }}
            alumniCounts={{
              total: alumni.length,
              sma: alumniSmaCount,
              smp: alumniSmpCount,
            }}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
          />

          <div className="flex-1 min-w-0 flex flex-col">
            {/* Top Workspace Header */}
            <header className="bg-white border-b border-slate-200 px-5 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-30">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="lg:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                  aria-label="Buka menu navigasi"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                  <div className="text-xs text-slate-500 truncate">
                    SMP IT - SMA IT Ummul Quro Tasikmalaya ·{' '}
                    {activePortal === 'psb'
                      ? `Data PSB (${taConfig.activeYear === 'ALL' ? 'Semua TA' : `TA ${taConfig.activeYear}`})`
                      : activePortal === 'santri'
                        ? `Data Santri Aktif (${santriEffectiveYear === 'ALL' ? 'Semua TA' : `TA ${santriEffectiveYear}`})`
                        : 'Arsip Data Alumni (Semua Angkatan)'} ·{' '}
                    {isCloudMode ? 'Sinkronisasi Cloud' : taConfig.teamName}
                  </div>
                  <h1 className="text-base lg:text-lg font-bold text-slate-900 truncate">
                    {activePortal === 'psb'
                      ? PSB_VIEW_TITLES[activeView]
                      : activePortal === 'santri'
                        ? SANTRI_VIEW_TITLES[santriTab]
                        : ALUMNI_VIEW_TITLES[alumniTab]}
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {/* Tahun Ajaran Switcher */}
                {activePortal === 'psb' ? (
                  <div className="inline-flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-lg p-1">
                    <select
                      aria-label="Pilih Tahun Ajaran PSB"
                      value={taConfig.activeYear}
                      onChange={(e) =>
                        handleUpdateTaConfig({
                          ...taConfig,
                          activeYear: e.target.value,
                        })
                      }
                      className="bg-white text-xs font-mono font-bold text-slate-900 px-2.5 py-1.5 rounded-md border border-slate-200 focus:outline-none focus:border-teal-700 cursor-pointer"
                    >
                      {availableYears.map((yr) => {
                        const cnt = yearApplicantCounts[yr] || 0;
                        return (
                          <option key={yr} value={yr}>
                            PSB TA {yr}
                            {cnt > 0 ? ` (${cnt})` : ''}
                          </option>
                        );
                      })}
                      <option value="ALL">
                        Semua TA ({applicants.length})
                      </option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setTaModalOpen(true)}
                      title="Kelola Tahun Ajaran & Tim"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-white rounded-md transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <CalendarRange className="w-3.5 h-3.5 text-teal-700" />
                      <span className="hidden md:inline">Kelola TA</span>
                      {isCloudMode && isAdmin && cloudRequests.length > 0 && (
                        <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-amber-600 text-white rounded">
                          {cloudRequests.length}
                        </span>
                      )}
                    </button>
                  </div>
                ) : activePortal === 'santri' ? (
                  <div className="inline-flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-lg p-1">
                    <select
                      aria-label="Pilih Tahun Ajaran Santri Aktif"
                      value={santriYearOverride}
                      onChange={(e) => setSantriYearOverride(e.target.value)}
                      className="bg-white text-xs font-mono font-bold text-slate-900 px-2.5 py-1.5 rounded-md border border-slate-200 focus:outline-none focus:border-sky-700 cursor-pointer"
                    >
                      <option value="AUTO">
                        {pairedSantriYear === 'ALL'
                          ? 'Semua TA'
                          : isPairedCyclePsbYear(taConfig.activeYear)
                            ? `Beriringan: TA ${pairedSantriYear}`
                            : `Santri Aktif: TA ${pairedSantriYear}`}
                      </option>
                      {availableYears.map((yr) => (
                        <option key={yr} value={yr}>
                          Santri TA {yr}
                        </option>
                      ))}
                      <option value="ALL">Semua TA</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setTaModalOpen(true)}
                      title="Kelola Tahun Ajaran & Tim"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-white rounded-md transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <CalendarRange className="w-3.5 h-3.5 text-sky-700" />
                      <span className="hidden md:inline">Kelola TA</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTaModalOpen(true)}
                    title="Kelola Tahun Ajaran & Tim"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 hover:bg-white rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <CalendarRange className="w-3.5 h-3.5 text-amber-700" />
                    <span className="hidden md:inline">Kelola TA</span>
                  </button>
                )}

                {activePortal === 'psb' ? (
                  isCloudMode && !hasTeamAccess && hasTuAccess ? null : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenNewLead()}
                        className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Input Lead</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenNewApplicant(
                            activeView === 'internal'
                              ? 'internal_sma'
                              : activeView === 'external'
                                ? 'eksternal_smp'
                                : undefined
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah Pendaftar</span>
                      </button>

                      {activeView === 'overview' && (
                        <>
                          <div className="relative" ref={statusInfoRef}>
                            <button
                              type="button"
                              onClick={() => {
                                setBasisSettingsOpen(false);
                                setStatusInfoOpen((v) => !v);
                              }}
                              aria-expanded={statusInfoOpen}
                              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                                statusInfoOpen
                                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <Info className="w-3.5 h-3.5 text-amber-600" />
                              <span>Keterangan Status</span>
                            </button>

                            {statusInfoOpen && (
                              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg p-3.5 z-50 space-y-2.5 text-left">
                                <div className="text-xs font-bold text-slate-900">
                                  Keterangan Aturan Hitung &amp; Status PSB
                                </div>
                                <div className="space-y-2 text-[11px] text-slate-600 leading-relaxed">
                                  <div className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-200/80">
                                    <span className="font-bold text-emerald-900">
                                      Diterima ({countDiterimaOverview}):
                                    </span>{' '}
                                    Calon santri telah resmi diterima dan dihitung ke dalam capaian target kuota masuk.
                                  </div>
                                  <div className="p-2 rounded-lg bg-amber-50/70 border border-amber-200/80">
                                    <span className="font-bold text-amber-950">
                                      Internal Ragu ({countInternalRaguOverview}):
                                    </span>{' '}
                                    Belum mendaftar lanjut SMA IT UQ, namun belum memutuskan mengundurkan diri.
                                  </div>
                                  <div className="p-2 rounded-lg bg-amber-50/70 border border-amber-200/80">
                                    <span className="font-bold text-amber-950">
                                      Eksternal Ragu ({countExternalRaguOverview}):
                                    </span>{' '}
                                    Baru sampai tahap mendaftar saja (belum dipastikan diterima/daftar ulang).
                                  </div>
                                  <div className="p-2 rounded-lg bg-red-50/70 border border-red-200/80">
                                    <span className="font-bold text-red-900">
                                      Mengundurkan Diri ({countMundurOverview}):
                                    </span>{' '}
                                    Tidak dihitung ke capaian Masuk/Diterima dan dipantau terpisah sebagai evaluasi panitia.
                                  </div>
                                </div>
                                <div className="text-[11px] text-slate-500 border-t border-slate-100 pt-2">
                                  Status{' '}
                                  <span className="font-semibold text-amber-900">
                                    Ragu
                                  </span>{' '}
                                  (total {countRaguTotalOverview}) dan{' '}
                                  <span className="font-semibold text-red-700">
                                    Mengundurkan Diri
                                  </span>{' '}
                                  tidak dihitung ke angka Masuk/Diterima.
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="relative" ref={basisSettingsRef}>
                            <button
                              type="button"
                              onClick={() => {
                                setStatusInfoOpen(false);
                                setBasisSettingsOpen((v) => !v);
                              }}
                              aria-expanded={basisSettingsOpen}
                              aria-label="Pengaturan Hitung Angka Masuk"
                              title="Pengaturan Hitung Angka Masuk"
                              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                                basisSettingsOpen ||
                                masukBasis !== 'diterima_only'
                                  ? 'bg-teal-50 border-teal-300 text-teal-800'
                                  : 'bg-white border-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                              }`}
                            >
                              <Settings className="w-4 h-4" />
                            </button>

                            {basisSettingsOpen && (
                              <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg p-3.5 z-50 space-y-2.5 text-left">
                                <div>
                                  <div className="text-xs font-bold text-slate-900">
                                    Aturan Hitung Angka Masuk
                                  </div>
                                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                                    Menentukan pendaftar yang dihitung dalam angka Masuk pada kartu &amp; tabel kuota. Status Ragu &amp; Mundur tidak dihitung.
                                  </p>
                                </div>
                                <div className="space-y-1.5">
                                  {(
                                    [
                                      {
                                        value: 'diterima_only',
                                        label: 'Hanya Diterima (Default)',
                                        count: countDiterimaOverview,
                                        desc: 'Hanya santri berstatus Diterima (Ragu & Mundur dipantau terpisah)',
                                      },
                                      {
                                        value: 'exclude_ragu',
                                        label: 'Proses & Diterima',
                                        count: countProsesAndDiterimaOverview,
                                        desc: 'Mendaftar, Tes Seleksi, & Diterima (tanpa Ragu & Mundur)',
                                      },
                                    ] as const
                                  ).map((opt) => {
                                    const selected = masukBasis === opt.value;
                                    return (
                                      <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() =>
                                          handleChangeMasukBasis(opt.value)
                                        }
                                        className={`w-full text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                                          selected
                                            ? 'bg-teal-50/70 border-teal-500 text-slate-900'
                                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                        }`}
                                      >
                                        <div className="min-w-0">
                                          <div className="text-xs font-semibold flex items-center gap-1.5">
                                            <span>{opt.label}</span>
                                            <span className="font-mono tabular-nums text-[11px] text-slate-500">
                                              ({opt.count})
                                            </span>
                                          </div>
                                          <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                                            {opt.desc}
                                          </div>
                                        </div>
                                        {selected && (
                                          <Check className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </>
                  )
                ) : activePortal === 'santri' ? (
                  <>
                    {canManagePromotion && (
                      <button
                        type="button"
                        onClick={() => setPromotionModalOpen(true)}
                        className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-teal-700" />
                        <span>Naik Kelas & Impor PSB</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenNewStudent(
                          santriTab === 'sma' ? 'SMA IT' : 'SMP IT'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-sky-700 text-white text-xs font-semibold rounded-lg hover:bg-sky-800 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Santri</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleOpenNewAlumni}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 text-white text-xs font-semibold rounded-lg hover:bg-amber-700 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {alumniTab === 'smp'
                        ? 'Tambah Lulusan SMP'
                        : 'Tambah Alumni'}
                    </span>
                  </button>
                )}
              </div>
            </header>

            {/* Main Viewport */}
            <main className="flex-1 p-5 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
              {(dataError || authError) && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 break-words">
                  {dataError || authError}
                </div>
              )}

              {activePortal === 'psb' ? (
                <>
                  {activeView === 'overview' && (
                    <OverviewView
                      applicants={scopedApplicants}
                      leads={scopedLeads}
                      activeYear={taConfig.activeYear}
                      availableYears={availableYears}
                      otherYearSummaries={otherYearSummaries}
                      loading={loadingData}
                      onNavigate={setActiveView}
                      onSelectAcademicYear={(yr) =>
                        handleUpdateTaConfig({ ...taConfig, activeYear: yr })
                      }
                      onOpenNewApplicant={handleOpenNewApplicant}
                      onOpenNewLead={() => handleOpenNewLead()}
                      quotaVersion={quotaVersion}
                      onQuotaSaved={handleQuotaSaved}
                      masukBasis={masukBasis}
                      hasTuAccess={!isCloudMode || hasTuAccess}
                      tuTariffs={tuTariffs}
                    />
                  )}

                  {activeView === 'internal' && (
                    <ApplicantsTableView
                      mode="internal"
                      applicants={scopedApplicants}
                      hasTuAccess={!isCloudMode || hasTuAccess}
                      onAddNew={handleOpenNewApplicant}
                      onEdit={handleOpenEditApplicant}
                      onChangeStatus={(item) => setStatusTarget(item)}
                      onChangePaymentStatus={handleChangePaymentStatus}
                      onDelete={(item) =>
                        setDeleteTarget({ type: 'applicant', item })
                      }
                    />
                  )}

                  {activeView === 'external' && (
                    <ApplicantsTableView
                      mode="external"
                      applicants={scopedApplicants}
                      hasTuAccess={!isCloudMode || hasTuAccess}
                      onAddNew={handleOpenNewApplicant}
                      onEdit={handleOpenEditApplicant}
                      onChangeStatus={(item) => setStatusTarget(item)}
                      onChangePaymentStatus={handleChangePaymentStatus}
                      onDelete={(item) =>
                        setDeleteTarget({ type: 'applicant', item })
                      }
                    />
                  )}

                  {activeView === 'pipeline' && (
                    <PipelineView
                      applicants={scopedApplicants}
                      onChangeStatus={(item) => setStatusTarget(item)}
                      onEdit={handleOpenEditApplicant}
                      onUpdateReRegistrationDocs={handleUpdateReRegistrationDocs}
                    />
                  )}

                  {activeView === 'leads' && (
                    <LeadsView
                      leads={scopedLeads}
                      onAddNew={handleOpenNewLead}
                      onEdit={handleOpenEditLead}
                      onConvertToApplicant={handleConvertLeadToApplicant}
                      onDelete={(item) => setDeleteTarget({ type: 'lead', item })}
                    />
                  )}

                  {activeView === 'tu_finance' && (
                    <TuFinanceView
                      applicants={scopedApplicants}
                      activeYear={taConfig.activeYear}
                      tuTariffs={tuTariffs}
                      currentOperatorLabel={
                        isCloudMode
                          ? user?.displayName || user?.email || 'Tim TU'
                          : taConfig.teamName
                      }
                      isCloudMode={isCloudMode}
                      isAdmin={isAdmin}
                      isAdmisiDefault={isAdmisiDefault}
                      hasTuAccess={hasTuAccess}
                      onJoinWithTuPin={handleJoinWithTuPin}
                      onSaveTariffs={handleSaveTuTariffs}
                      onSaveAnnualPayments={handleSaveAnnualPayments}
                    />
                  )}

                  {activeView === 'analytics' && (
                    <AnalyticsView
                      applicants={scopedApplicants}
                      leads={scopedLeads}
                      activeYear={taConfig.activeYear}
                      tuTariffs={tuTariffs}
                    />
                  )}
                </>
              ) : activePortal === 'santri' ? (
                <>
                  {santriTab === 'overview' ? (
                    <SantriOverviewView
                      students={scopedStudents}
                      alumniCount={alumni.length}
                      activeYear={santriEffectiveYear}
                      psbYear={taConfig.activeYear}
                      loading={loadingData}
                      onNavigateTab={setSantriTab}
                      onOpenNewStudent={handleOpenNewStudent}
                      onOpenAlumniPortal={() => switchPortal('alumni')}
                      onOpenPromotion={
                        canManagePromotion
                          ? () => setPromotionModalOpen(true)
                          : undefined
                      }
                    />
                  ) : (
                    <SantriTableView
                      mode={santriTab}
                      students={scopedStudents}
                      activeYear={santriEffectiveYear}
                      onAddNew={handleOpenNewStudent}
                      onEdit={handleOpenEditStudent}
                      onDelete={(item) =>
                        setDeleteTarget({ type: 'student', item })
                      }
                      onOpenPromotion={
                        canManagePromotion
                          ? () => setPromotionModalOpen(true)
                          : undefined
                      }
                    />
                  )}
                </>
              ) : (
                <AlumniView
                  mode={alumniTab}
                  alumni={alumni}
                  onAddNew={handleOpenNewAlumni}
                  onEdit={handleOpenEditAlumni}
                  onDelete={(item) =>
                    setDeleteTarget({ type: 'alumni', item })
                  }
                />
              )}
            </main>
          </div>
        </div>
      )}

      {/* Modals (shared across Hub & Dashboards) */}
      <ApplicantFormModal
        open={applicantModalOpen}
        editingApplicant={editingApplicant}
        initialValues={applicantInitialValues}
        recentApplicants={applicants}
        availableYears={availableYears}
        defaultAcademicYear={defaultFormYear}
        onClose={() => setApplicantModalOpen(false)}
        onSubmit={handleSaveApplicant}
      />

      <StatusReasonModal
        applicant={statusTarget}
        hasTuAccess={!isCloudMode || hasTuAccess}
        onClose={() => setStatusTarget(null)}
        onSubmit={handleSaveStatus}
      />

      <LeadFormModal
        open={leadModalOpen}
        editingLead={editingLead}
        defaultCategory={defaultLeadCategory}
        availableYears={availableYears}
        defaultAcademicYear={defaultFormYear}
        onClose={() => setLeadModalOpen(false)}
        onSubmit={handleSaveLead}
      />

      <SantriFormModal
        open={santriModalOpen}
        editingStudent={editingStudent}
        defaultUnit={defaultStudentUnit}
        availableYears={availableYears}
        defaultAcademicYear={defaultSantriFormYear}
        onClose={() => setSantriModalOpen(false)}
        onSubmit={handleSaveStudent}
      />

      <AlumniFormModal
        open={alumniModalOpen}
        editingAlumni={editingAlumni}
        defaultUnit={alumniTab === 'smp' ? 'SMP IT' : 'SMA IT'}
        availableYears={availableYears}
        defaultAcademicYear={defaultSantriFormYear}
        onClose={() => setAlumniModalOpen(false)}
        onSubmit={handleSaveAlumni}
      />

      <GradePromotionModal
        open={promotionModalOpen}
        canExecutePromotion={canManagePromotion}
        lastRollback={lastPromotionRollback}
        availableYears={availableYears}
        defaultSantriYear={santriEffectiveYear}
        defaultPsbYear={taConfig.activeYear}
        allStudents={students}
        allApplicants={applicants}
        allAlumni={alumni}
        onClose={() => setPromotionModalOpen(false)}
        onExecute={handleExecutePromotion}
        onRollback={handleRollbackPromotion}
      />

      <AcademicYearModal
        open={taModalOpen}
        config={{ ...taConfig, years: availableYears }}
        allApplicants={applicants}
        allLeads={leads}
        isCloudMode={isCloudMode}
        isAdmin={isAdmin}
        isAdmisiDefault={isAdmisiDefault}
        hasTeamAccess={hasTeamAccess}
        hasTuAccess={hasTuAccess}
        currentUserUid={uid}
        currentUserEmail={user?.email || undefined}
        cloudAdmins={cloudAdmins}
        cloudAdminEmails={cloudAdminEmails}
        cloudAccessRequests={cloudRequests}
        teamPinInfo={teamPinInfo}
        cloudTeamMembers={cloudTeamMembers}
        tuPinInfo={tuPinInfo}
        cloudTuMembers={cloudTuMembers}
        requestPending={ownRequestPending}
        requestingAccess={requestingAccess}
        onSaveTeamPin={saveTeamPinSecret}
        onDeleteTeamPin={deleteTeamPinSecret}
        onRemoveTeamMember={removeCloudTeamMember}
        onJoinWithPin={handleJoinWithTeamPin}
        onSaveTuPin={saveTuPinSecret}
        onDeleteTuPin={deleteTuPinSecret}
        onRemoveTuMember={removeCloudTuMember}
        onJoinWithTuPin={handleJoinWithTuPin}
        onRequestAccess={handleRequestTeamAccess}
        onApproveAccessRequest={approveCloudAccessRequest}
        onRejectAccessRequest={rejectCloudAccessRequest}
        onAddAdminEmail={addCloudAdminEmail}
        onRemoveAdminEmail={removeCloudAdminEmail}
        onAddCloudAdmin={addCloudAdminMember}
        onRemoveCloudAdmin={removeCloudAdminMember}
        onClose={() => setTaModalOpen(false)}
        onUpdateConfig={handleUpdateTaConfig}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
      />

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.type === 'applicant'
            ? 'Hapus Data Pendaftar'
            : deleteTarget?.type === 'lead'
              ? 'Hapus Kontak Lead'
              : deleteTarget?.type === 'alumni'
                ? 'Hapus Data Alumni'
                : 'Hapus Data Santri Aktif'
        }
        description={
          deleteTarget?.type === 'applicant'
            ? `Apakah Anda yakin ingin menghapus data pendaftar "${deleteTarget.item.fullName}" (${deleteTarget.item.registrationCode})? Tindakan ini tidak dapat dibatalkan.`
            : deleteTarget?.type === 'lead'
              ? `Apakah Anda yakin ingin menghapus kontak lead "${deleteTarget.item.contactName}"? Tindakan ini tidak dapat dibatalkan.`
              : deleteTarget?.type === 'student'
                ? `Apakah Anda yakin ingin menghapus data santri "${deleteTarget.item.fullName}" (${deleteTarget.item.nis})? Tindakan ini tidak dapat dibatalkan.`
                : deleteTarget?.type === 'alumni'
                  ? `Apakah Anda yakin ingin menghapus data alumni "${deleteTarget.item.fullName}" (Angkatan ${deleteTarget.item.graduationYear})? Tindakan ini tidak dapat dibatalkan.`
                  : ''
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DashboardShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
