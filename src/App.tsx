import { useEffect, useMemo, useState } from 'react';
import { CalendarRange, Menu, Plus, UserPlus } from 'lucide-react';
import { AcademicYearModal } from './components/AcademicYearModal';
import { AnalyticsView } from './components/AnalyticsView';
import { ApplicantFormModal } from './components/ApplicantFormModal';
import { ApplicantsTableView } from './components/ApplicantsTableView';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LeadFormModal } from './components/LeadFormModal';
import { LeadsView } from './components/LeadsView';
import { OverviewView } from './components/OverviewView';
import { PipelineView } from './components/PipelineView';
import { PortalHub } from './components/PortalHub';
import { SantriFormModal } from './components/SantriFormModal';
import { SantriOverviewView } from './components/SantriOverviewView';
import { SantriTableView } from './components/SantriTableView';
import { Sidebar } from './components/Sidebar';
import { StatusReasonModal } from './components/StatusReasonModal';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import {
  AcademicYearConfig,
  loadAcademicYearConfig,
  saveAcademicYearConfig,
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
  deleteTeamPinSecret,
  joinWithTeamPin,
  rejectCloudAccessRequest,
  removeCloudAdminEmail,
  removeCloudAdminMember,
  removeCloudTeamMember,
  requestCloudTeamAccess,
  saveCloudWorkspaceSettings,
  saveTeamPinSecret,
  subscribeCloudAccessRequests,
  subscribeCloudAdminEmails,
  subscribeCloudAdmins,
  subscribeCloudTeamMembers,
  subscribeCloudWorkspaceSettings,
  subscribeOwnAccessRequest,
  subscribeTeamPinSecret,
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
  seedLocalSampleData,
  updateLocalApplicant,
  updateLocalApplicantStatus,
  updateLocalLead,
} from './services/localPsbService';
import {
  createLocalActiveStudent,
  deleteLocalActiveStudent,
  ensureInitialSantriSeed,
  loadLocalActiveStudents,
  seedLocalSantriSample,
  updateLocalActiveStudent,
} from './services/localSantriService';
import {
  checkWorkspaceSeeded,
  createApplicant,
  createLead,
  deleteApplicant,
  deleteLead,
  markLeadConverted,
  seedSamplePsbData,
  subscribeApplicants,
  subscribeLeads,
  updateApplicant,
  updateApplicantStatus,
  updateLead,
} from './services/psbService';
import {
  createActiveStudent,
  deleteActiveStudent,
  subscribeActiveStudents,
  updateActiveStudent,
} from './services/santriService';
import {
  ActiveView,
  Applicant,
  ApplicantFormInput,
  DEFAULT_ACADEMIC_YEAR,
  Lead,
  LeadCategory,
  LeadFormInput,
  RegistrationStatus,
  RegistrationTrack,
  TargetLevel,
} from './types/psb';
import {
  ActiveStudent,
  ActiveStudentFormInput,
  SantriActiveTab,
} from './types/santri';

type PortalMode = 'hub' | 'psb' | 'santri';

const PSB_VIEW_TITLES: Record<ActiveView, string> = {
  overview: 'Ringkasan Penerimaan Santri Baru (PSB)',
  internal: 'Pendaftar Internal SMP IT (Kelas 9 Putra & Putri) → SMA IT',
  external: 'Pendaftar Eksternal SMP IT & SMA IT',
  pipeline: 'Tahap Status Pendaftaran',
  leads: 'Manajemen Kontak Leads PSB',
  analytics: 'Laporan & Analitik PSB',
};

const SANTRI_VIEW_TITLES: Record<SantriActiveTab, string> = {
  overview: 'Ringkasan Santri Aktif SMP IT & SMA IT',
  smp: 'Data Santri Aktif SMP IT (Kelas 7–9)',
  sma: 'Data Santri Aktif SMA IT (Kelas 10–12)',
  all: 'Seluruh Data Santri SMP IT & SMA IT',
};

function readPortalFromUrl(): PortalMode {
  try {
    const param = new URLSearchParams(window.location.search).get('portal');
    if (param === 'psb' || param === 'santri') return param;
  } catch {
    // ignore URL parse error
  }
  return 'hub';
}

function DashboardShell() {
  const { user, authReady, isAdmin, hasTeamAccess, authError, markPinStale } =
    useAuth();
  const [activePortal, setActivePortal] = useState<PortalMode>(() =>
    readPortalFromUrl()
  );
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [santriTab, setSantriTab] = useState<SantriActiveTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [taConfig, setTaConfig] = useState<AcademicYearConfig>(() =>
    loadAcademicYearConfig()
  );
  const [taModalOpen, setTaModalOpen] = useState(false);
  const [quotaVersion, setQuotaVersion] = useState(0);
  const [cloudAdmins, setCloudAdmins] = useState<CloudAdminMember[]>([]);
  const [cloudAdminEmails, setCloudAdminEmails] = useState<CloudAdminEmail[]>(
    []
  );
  const [cloudRequests, setCloudRequests] = useState<CloudAccessRequest[]>([]);
  const [teamPinInfo, setTeamPinInfo] = useState<CloudTeamPinInfo | null>(null);
  const [cloudTeamMembers, setCloudTeamMembers] = useState<CloudTeamMember[]>(
    []
  );
  const [ownRequestPending, setOwnRequestPending] = useState(false);
  const [requestingAccess, setRequestingAccess] = useState(false);

  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [students, setStudents] = useState<ActiveStudent[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [canSeedCloud, setCanSeedCloud] = useState(false);
  const [seeding, setSeeding] = useState(false);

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

  // Delete Modal State
  const [deleteTarget, setDeleteTarget] = useState<
    | { type: 'applicant'; item: Applicant }
    | { type: 'lead'; item: Lead }
    | { type: 'student'; item: ActiveStudent }
    | null
  >(null);

  const uid = user?.uid;
  const emailVerified = Boolean(user?.emailVerified);
  const isCloudMode = Boolean(authReady && uid && emailVerified);

  const switchPortal = (portal: PortalMode) => {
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
    const onPopState = () => {
      setActivePortal(readPortalFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshLocalState = () => {
    const local = loadLocalData();
    setApplicants(local.applicants);
    setLeads(local.leads);
    setStudents(loadLocalActiveStudents());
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
      if (
        !isAdmin &&
        hasTeamAccess &&
        (msg.includes('permission') || msg.includes('insufficient'))
      ) {
        markPinStale();
        setDataError(
          'Kode PIN Tim telah diganti oleh admin. Masukkan Kode PIN terbaru untuk menyinkronkan data kembali.'
        );
      } else {
        setDataError(err.message);
      }
      setLoadingData(false);
    };

    const unsubApplicants = subscribeApplicants(
      uid,
      hasTeamAccess,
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

    const unsubSettings = subscribeCloudWorkspaceSettings((remoteTa) => {
      setTaConfig(remoteTa);
      setQuotaVersion((v) => v + 1);
    });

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

    const unsubRequests = isAdmin
      ? subscribeCloudAccessRequests((reqs) => setCloudRequests(reqs))
      : subscribeOwnAccessRequest(uid, (pending) => {
          setOwnRequestPending(pending);
        });

    checkWorkspaceSeeded(uid).then((alreadySeeded) => {
      setCanSeedCloud(!alreadySeeded);
    });

    return () => {
      unsubApplicants();
      unsubLeads();
      unsubStudents();
      unsubSettings();
      unsubAdmins();
      unsubAdminEmails();
      unsubTeamPin();
      unsubTeamMembers();
      unsubRequests();
    };
  }, [authReady, isCloudMode, uid, isAdmin, hasTeamAccess]);

  // Combine configured years with any years found in records
  const availableYears = useMemo(() => {
    const dataYears = [
      ...applicants.map((a) => a.academicYear),
      ...leads.map((l) => l.academicYear),
      ...students.map((s) => s.academicYear),
    ];
    return sortAcademicYears([...taConfig.years, ...dataYears]);
  }, [taConfig.years, applicants, leads, students]);

  // Filter PSB and Active Students by selected TA
  const scopedApplicants = useMemo(() => {
    if (taConfig.activeYear === 'ALL') return applicants;
    return applicants.filter((a) => a.academicYear === taConfig.activeYear);
  }, [applicants, taConfig.activeYear]);

  const scopedLeads = useMemo(() => {
    if (taConfig.activeYear === 'ALL') return leads;
    return leads.filter((l) => l.academicYear === taConfig.activeYear);
  }, [leads, taConfig.activeYear]);

  const scopedStudents = useMemo(() => {
    if (taConfig.activeYear === 'ALL') return students;
    return students.filter((s) => s.academicYear === taConfig.activeYear);
  }, [students, taConfig.activeYear]);

  const defaultFormYear =
    taConfig.activeYear === 'ALL'
      ? availableYears[availableYears.length - 1] || DEFAULT_ACADEMIC_YEAR
      : taConfig.activeYear;

  const handleUpdateTaConfig = (next: AcademicYearConfig) => {
    const saved = saveAcademicYearConfig(next);
    setTaConfig(saved);
    if (isCloudMode && hasTeamAccess) {
      saveCloudWorkspaceSettings(saved).catch(() => {});
    }
  };

  const handleQuotaSaved = () => {
    if (isCloudMode && hasTeamAccess) {
      saveCloudWorkspaceSettings(taConfig).catch(() => {});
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
    }
  ) => {
    if (isCloudMode) {
      await updateApplicantStatus(applicantId, payload);
      return;
    }
    updateLocalApplicantStatus(applicantId, payload);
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
    setApplicantInitialValues({
      academicYear: lead.academicYear || defaultFormYear,
      fullName: lead.childName,
      gender: lead.childGender,
      track: lead.track,
      domicileCity: lead.domicileCity,
      originSchoolName: lead.originSchoolName,
      promoName: lead.promoInterest || 'Reguler / Tanpa Promo',
      promoBenefit:
        lead.promoInterest && lead.promoInterest !== 'Reguler / Tanpa Promo'
          ? 'Potongan sesuai ketentuan Program Promo Awal Tahun'
          : 'Biaya Pendidikan Standar',
      infoSource: lead.infoSource || 'Media Sosial (IG / TikTok / YouTube)',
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

  // Seed Sample Data
  const handleSeedPsbSample = async () => {
    setSeeding(true);
    try {
      if (isCloudMode && user) {
        const seeded = await seedSamplePsbData(
          user.uid,
          user.email || 'panitia@pesantren.id',
          defaultFormYear
        );
        if (seeded) {
          setCanSeedCloud(false);
        }
      } else {
        seedLocalSampleData(defaultFormYear);
        refreshLocalState();
      }
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Gagal memuat data contoh.'
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleSeedSantriSample = async () => {
    setSeeding(true);
    try {
      if (isCloudMode && user) {
        const samples: ActiveStudentFormInput[] = [
          {
            academicYear: defaultFormYear,
            nis: 'UQ-SMP-2601',
            fullName: 'Muhammad Rayyan Al-Fatih',
            gender: 'Putra',
            unitLevel: 'SMP IT',
            gradeLevel: 'Kelas 7',
            className: '7A Ikhwan',
            dormitoryRoom: 'Asrama Abu Bakar · Kmr 02',
            originRegion: 'Kota Tasikmalaya',
            originSchool: 'SDIT Ummul Quro Tasikmalaya',
            originSchoolAddress:
              'Jl. Paseh No. 45, Kec. Cihideung, Kota Tasikmalaya',
            guardianName: 'Ust. Dadan Ramdani',
            guardianPhone: '0813-2244-5501',
            parentOccupation: 'Guru / Dosen / Tenaga Pendidik',
            siblingFollowUpStatus: 'potensial_psb',
            siblingName: 'Zaydan Al-Fatih',
            siblingEducationLevel: 'SD / MI Kelas 6',
            siblingTargetYear: '2027/2028',
            siblingNotes:
              'Adik kelas 6 SDIT, wali berencana mendaftarkan ke SMP IT tahun depan.',
          },
          {
            academicYear: defaultFormYear,
            nis: 'UQ-SMA-2601',
            fullName: 'Hasan Al-Banna Putra',
            gender: 'Putra',
            unitLevel: 'SMA IT',
            gradeLevel: 'Kelas 10',
            className: '10 IPA Ikhwan',
            dormitoryRoom: 'Asrama Ali bin Abi Thalib · Kmr 01',
            originRegion: 'Kota Bandung',
            originSchool: 'SMP IT Ummul Quro Tasikmalaya',
            originSchoolAddress: 'Jl. Cieunteung Gede No. 12, Kota Tasikmalaya',
            guardianName: 'Drs. Wahyu Pratama',
            guardianPhone: '0812-9911-2233',
            parentOccupation: 'Dokter / Tenaga Kesehatan',
            siblingFollowUpStatus: 'sudah_daftar',
            siblingName: 'Safira Azzahra Putri',
            siblingEducationLevel: 'SD / MI Kelas 6',
            siblingTargetYear: '2026/2027',
            siblingNotes: 'Sudah mengisi formulir PSB SMP IT.',
          },
        ];
        for (const item of samples) {
          await createActiveStudent(
            item,
            user.uid,
            user.email || 'tu@ummulquro.sch.id'
          );
        }
      } else {
        seedLocalSantriSample(defaultFormYear);
        refreshLocalState();
      }
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Gagal memuat data contoh santri.'
      );
    } finally {
      setSeeding(false);
    }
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
      } else {
        await deleteActiveStudent(deleteTarget.item.id);
      }
      return;
    }

    if (deleteTarget.type === 'applicant') {
      deleteLocalApplicant(deleteTarget.item.id);
    } else if (deleteTarget.type === 'lead') {
      deleteLocalLead(deleteTarget.item.id);
    } else {
      deleteLocalActiveStudent(deleteTarget.item.id);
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

  const santriSmpCount = scopedStudents.filter(
    (s) => s.unitLevel === 'SMP IT'
  ).length;
  const santriSmaCount = scopedStudents.filter(
    (s) => s.unitLevel === 'SMA IT'
  ).length;

  const canSeedPsbForScope =
    scopedApplicants.length === 0 &&
    scopedLeads.length === 0 &&
    (!isCloudMode || canSeedCloud);

  const canSeedSantriForScope = scopedStudents.length === 0;

  return (
    <>
      {activePortal === 'hub' ? (
        <PortalHub
          applicants={scopedApplicants}
          leads={scopedLeads}
          students={scopedStudents}
          taConfig={taConfig}
          availableYears={availableYears}
          loading={loadingData}
          requestPending={ownRequestPending}
          requestingAccess={requestingAccess}
          pendingRequestsCount={cloudRequests.length}
          onJoinWithPin={handleJoinWithTeamPin}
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
            teamName={taConfig.teamName}
            pendingRequestsCount={cloudRequests.length}
            onJoinWithPin={handleJoinWithTeamPin}
            onOpenTaModal={() => setTaModalOpen(true)}
            onSwitchPortal={switchPortal}
            onNavigatePsb={setActiveView}
            onNavigateSantri={setSantriTab}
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
                    {activePortal === 'psb' ? 'Data PSB' : 'Data Santri Aktif'} ·{' '}
                    {isCloudMode ? 'Sinkronisasi Cloud' : taConfig.teamName}
                  </div>
                  <h1 className="text-base lg:text-lg font-bold text-slate-900 truncate">
                    {activePortal === 'psb'
                      ? PSB_VIEW_TITLES[activeView]
                      : SANTRI_VIEW_TITLES[santriTab]}
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {/* Tahun Ajaran Switcher */}
                <div className="inline-flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-lg p-1">
                  <select
                    aria-label="Pilih Tahun Ajaran"
                    value={taConfig.activeYear}
                    onChange={(e) =>
                      handleUpdateTaConfig({
                        ...taConfig,
                        activeYear: e.target.value,
                      })
                    }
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

                {activePortal === 'psb' ? (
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
                  </>
                ) : (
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
                      loading={loadingData}
                      canSeed={canSeedPsbForScope}
                      seeding={seeding}
                      onSeedSample={handleSeedPsbSample}
                      onNavigate={setActiveView}
                      onOpenNewApplicant={handleOpenNewApplicant}
                      onOpenNewLead={() => handleOpenNewLead()}
                      quotaVersion={quotaVersion}
                      onQuotaSaved={handleQuotaSaved}
                    />
                  )}

                  {activeView === 'internal' && (
                    <ApplicantsTableView
                      mode="internal"
                      applicants={scopedApplicants}
                      onAddNew={handleOpenNewApplicant}
                      onEdit={handleOpenEditApplicant}
                      onChangeStatus={(item) => setStatusTarget(item)}
                      onDelete={(item) =>
                        setDeleteTarget({ type: 'applicant', item })
                      }
                    />
                  )}

                  {activeView === 'external' && (
                    <ApplicantsTableView
                      mode="external"
                      applicants={scopedApplicants}
                      onAddNew={handleOpenNewApplicant}
                      onEdit={handleOpenEditApplicant}
                      onChangeStatus={(item) => setStatusTarget(item)}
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

                  {activeView === 'analytics' && (
                    <AnalyticsView
                      applicants={scopedApplicants}
                      leads={scopedLeads}
                    />
                  )}
                </>
              ) : (
                <>
                  {santriTab === 'overview' ? (
                    <SantriOverviewView
                      students={scopedStudents}
                      activeYear={taConfig.activeYear}
                      loading={loadingData}
                      canSeed={canSeedSantriForScope}
                      seeding={seeding}
                      onSeedSample={handleSeedSantriSample}
                      onNavigateTab={setSantriTab}
                      onOpenNewStudent={handleOpenNewStudent}
                    />
                  ) : (
                    <SantriTableView
                      mode={santriTab}
                      students={scopedStudents}
                      activeYear={taConfig.activeYear}
                      onAddNew={handleOpenNewStudent}
                      onEdit={handleOpenEditStudent}
                      onDelete={(item) =>
                        setDeleteTarget({ type: 'student', item })
                      }
                    />
                  )}
                </>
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
        availableYears={availableYears}
        defaultAcademicYear={defaultFormYear}
        onClose={() => setApplicantModalOpen(false)}
        onSubmit={handleSaveApplicant}
      />

      <StatusReasonModal
        applicant={statusTarget}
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
        defaultAcademicYear={defaultFormYear}
        onClose={() => setSantriModalOpen(false)}
        onSubmit={handleSaveStudent}
      />

      <AcademicYearModal
        open={taModalOpen}
        config={{ ...taConfig, years: availableYears }}
        allApplicants={applicants}
        allLeads={leads}
        isCloudMode={isCloudMode}
        isAdmin={isAdmin}
        hasTeamAccess={hasTeamAccess}
        currentUserUid={uid}
        currentUserEmail={user?.email || undefined}
        cloudAdmins={cloudAdmins}
        cloudAdminEmails={cloudAdminEmails}
        cloudAccessRequests={cloudRequests}
        teamPinInfo={teamPinInfo}
        cloudTeamMembers={cloudTeamMembers}
        requestPending={ownRequestPending}
        requestingAccess={requestingAccess}
        onSaveTeamPin={saveTeamPinSecret}
        onDeleteTeamPin={deleteTeamPinSecret}
        onRemoveTeamMember={removeCloudTeamMember}
        onJoinWithPin={handleJoinWithTeamPin}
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
              : 'Hapus Data Santri Aktif'
        }
        description={
          deleteTarget?.type === 'applicant'
            ? `Apakah Anda yakin ingin menghapus data pendaftar "${deleteTarget.item.fullName}" (${deleteTarget.item.registrationCode})? Tindakan ini tidak dapat dibatalkan.`
            : deleteTarget?.type === 'lead'
              ? `Apakah Anda yakin ingin menghapus kontak lead "${deleteTarget.item.contactName}"? Tindakan ini tidak dapat dibatalkan.`
              : deleteTarget?.type === 'student'
                ? `Apakah Anda yakin ingin menghapus data santri "${deleteTarget.item.fullName}" (${deleteTarget.item.nis})? Tindakan ini tidak dapat dibatalkan.`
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
