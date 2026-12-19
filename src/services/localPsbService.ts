import { Timestamp } from 'firebase/firestore';
import {
  AnnualFeePaymentEntry,
  Applicant,
  ApplicantFormInput,
  DEFAULT_ACADEMIC_YEAR,
  DEFAULT_PROMO_BENEFIT,
  DEFAULT_REGISTRATION_FEE,
  InternalDiscountScheme,
  isLegacyPromoBenefit,
  isStandardPromoBenefitPreset,
  Lead,
  LeadFormInput,
  normalizeAnnualFeeAmount,
  normalizeAnnualFeePayments,
  normalizeEnrollmentType,
  normalizeInfoSourceOption,
  normalizeInternalDiscountScheme,
  normalizePaymentStatus,
  normalizePromoName,
  normalizeRegistrationFee,
  normalizeReRegistrationDocs,
  normalizeTargetGrade,
  normalizeYoungerSiblings,
  PaymentStatus,
  PROMO_KELUARGA_JAUH_BENEFIT,
  PROMO_KELUARGA_JAUH_NAME,
  PROMO_MAHROM_ALUMNI_NAME,
  RegistrationStatus,
  ReRegistrationDocs,
  shouldMigrateApplicantInfoSourceToSibling,
  shouldMigrateKeluargaJauhPromoTo70,
  shouldMigrateLeadInfoSourceToSibling,
  shouldMigrateMahromAlumniPromo,
  SIBLING_INFO_SOURCE,
} from '../types/psb';
import {
  normalizeLeadFollowUpStatus,
  sanitizeAcademicYear,
  sanitizeApplicantPayload,
  sanitizeLeadPayload,
  validateApplicantInput,
  validateLeadInput,
} from '../utils/validation';
import {
  computeExternalApplicantLeadSyncPlan,
  type LeadConversionSyncFields,
} from '../utils/leadSync';

const APPLICANTS_KEY = 'psb_pesantren_applicants_v1';
const LEADS_KEY = 'psb_pesantren_leads_v1';
const SEEDED_KEY = 'psb_pesantren_local_seeded_v1';
const LOCAL_PROMO60_MIGRATED_KEY = 'psb_promo60_migration_v2';
const LOCAL_SIBLING_MIGRATED_KEY = 'psb_sibling_source_migration_v2';
const LOCAL_KELUARGA_JAUH_70_KEY = 'psb_keluarga_jauh_70_migration_v1';
const LOCAL_MAHROM_ALUMNI_KEY = 'psb_mahrom_alumni_migration_v1';
const PROMO_BENEFIT_CACHE_KEY = 'psb_last_promo_benefit_v1';

type StoredApplicant = Omit<
  Applicant,
  'createdAt' | 'updatedAt' | 'academicYear' | 'paymentStatus' | 'registrationFeeAmount'
> & {
  academicYear?: string;
  infoSourceDetail?: string;
  paymentStatus?: PaymentStatus;
  registrationFeeAmount?: number;
  createdAtMs: number;
  updatedAtMs: number;
};

type StoredLead = Omit<
  Lead,
  'createdAt' | 'updatedAt' | 'academicYear' | 'nextFollowUpDate'
> & {
  academicYear?: string;
  infoSourceDetail?: string;
  nextFollowUpDate?: string;
  createdAtMs: number;
  updatedAtMs: number;
};

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function toApplicant(raw: StoredApplicant): Applicant {
  const fallbackDate = new Date(raw.createdAtMs || Date.now())
    .toISOString()
    .slice(0, 10);
  const promoName =
    normalizePromoName(raw.promoName) || 'Reguler / Tanpa Promo';
  const rawPromo = (raw.promoBenefit || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  const promoBenefit = shouldMigrateKeluargaJauhPromoTo70(
    promoName,
    rawPromo
  )
    ? PROMO_KELUARGA_JAUH_BENEFIT
    : isLegacyPromoBenefit(rawPromo)
      ? DEFAULT_PROMO_BENEFIT
      : rawPromo;
  const enrollmentType = normalizeEnrollmentType(raw.enrollmentType, raw.track);
  const targetGrade = normalizeTargetGrade(
    raw.targetGrade,
    raw.track,
    enrollmentType
  );
  return {
    ...raw,
    academicYear: raw.academicYear || DEFAULT_ACADEMIC_YEAR,
    enrollmentType,
    targetGrade,
    promoName,
    promoBenefit,
    infoSource: normalizeInfoSourceOption(raw.infoSource),
    infoSourceDetail: raw.infoSourceDetail || '',
    paymentStatus: normalizePaymentStatus(raw.paymentStatus),
    registrationFeeAmount:
      raw.track === 'internal_sma'
        ? 0
        : normalizeRegistrationFee(raw.registrationFeeAmount),
    annualFeePaidAmount: normalizeAnnualFeeAmount(raw.annualFeePaidAmount),
    annualFeePayments: normalizeAnnualFeePayments(raw.annualFeePayments),
    internalDiscountScheme: normalizeInternalDiscountScheme(
      raw.internalDiscountScheme
    ),
    internalCustomDiscountAmount: normalizeAnnualFeeAmount(
      raw.internalCustomDiscountAmount
    ),
    reRegistrationDocs: normalizeReRegistrationDocs(raw.reRegistrationDocs),
    hasNoYoungerSibling: raw.hasNoYoungerSibling === true,
    youngerSiblings: normalizeYoungerSiblings(raw.youngerSiblings),
    skipAutoLeadSync: raw.skipAutoLeadSync === true,
    registrationDate: raw.registrationDate || fallbackDate,
    createdAt: Timestamp.fromMillis(raw.createdAtMs),
    updatedAt: Timestamp.fromMillis(raw.updatedAtMs),
  };
}

function toLead(raw: StoredLead): Lead {
  return {
    ...raw,
    academicYear: raw.academicYear || DEFAULT_ACADEMIC_YEAR,
    infoSource: normalizeInfoSourceOption(raw.infoSource),
    infoSourceDetail: raw.infoSourceDetail || '',
    promoInterest: normalizePromoName(raw.promoInterest),
    followUpStatus: normalizeLeadFollowUpStatus(raw.followUpStatus),
    nextFollowUpDate: raw.nextFollowUpDate || '',
    isAutoFromRegistration: raw.isAutoFromRegistration === true,
    leadInputDate: raw.leadInputDate || '',
    createdAt: Timestamp.fromMillis(raw.createdAtMs),
    updatedAt: Timestamp.fromMillis(raw.updatedAtMs),
  };
}

function readStoredApplicants(): StoredApplicant[] {
  try {
    const raw = localStorage.getItem(APPLICANTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredApplicants(items: StoredApplicant[]) {
  localStorage.setItem(APPLICANTS_KEY, JSON.stringify(items));
}

function readStoredLeads(): StoredLead[] {
  try {
    const raw = localStorage.getItem(LEADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredLeads(items: StoredLead[]) {
  localStorage.setItem(LEADS_KEY, JSON.stringify(items));
}

export function ensureLocalPsbDataMigration(): void {
  try {
    const hasRunSweep =
      localStorage.getItem(LOCAL_PROMO60_MIGRATED_KEY) === 'true';
    const hasRunSiblingSweep =
      localStorage.getItem(LOCAL_SIBLING_MIGRATED_KEY) === 'true';

    const rawCache = localStorage.getItem(PROMO_BENEFIT_CACHE_KEY);
    if (rawCache) {
      try {
        const parsed = JSON.parse(rawCache) as {
          lastOverall?: string;
          byPromo?: Record<string, string>;
          history?: string[];
        };
        const cleanLast = isLegacyPromoBenefit(parsed.lastOverall)
          ? ''
          : (parsed.lastOverall || '').trim();
        const cleanByPromo: Record<string, string> = {};
        if (parsed.byPromo && typeof parsed.byPromo === 'object') {
          for (const [k, v] of Object.entries(parsed.byPromo)) {
            const normalizedKey = normalizePromoName(k) || k;
            if (typeof v === 'string' && !isLegacyPromoBenefit(v)) {
              cleanByPromo[normalizedKey] = shouldMigrateKeluargaJauhPromoTo70(
                normalizedKey,
                v
              )
                ? PROMO_KELUARGA_JAUH_BENEFIT
                : v.trim();
            } else if (
              normalizedKey.trim().toLowerCase() ===
              PROMO_KELUARGA_JAUH_NAME.toLowerCase()
            ) {
              cleanByPromo[normalizedKey] = PROMO_KELUARGA_JAUH_BENEFIT;
            }
          }
        }
        const cleanHistory = Array.isArray(parsed.history)
          ? parsed.history.filter(
              (v) => typeof v === 'string' && !isLegacyPromoBenefit(v)
            )
          : [];
        localStorage.setItem(
          PROMO_BENEFIT_CACHE_KEY,
          JSON.stringify({
            lastOverall: cleanLast,
            byPromo: cleanByPromo,
            history: cleanHistory,
          })
        );
      } catch {
        // Ignore corrupt cache
      }
    }

    const apps = readStoredApplicants();
    let appsChanged = false;
    const nextApps = apps.map((item) => {
      const rawPromoOriginal = item.promoBenefit || '';
      const rawPromo = rawPromoOriginal
        .replace(/[\r\n]+/g, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim();
      const hasMultiLinePromo = /[\r\n]/.test(rawPromoOriginal);
      const needsMahromPromoRename = shouldMigrateMahromAlumniPromo(
        item.promoName
      );
      const needsKeluargaJauh70Update = shouldMigrateKeluargaJauhPromoTo70(
        item.promoName,
        rawPromo
      );
      const needsPromoUpdate =
        needsKeluargaJauh70Update ||
        isLegacyPromoBenefit(rawPromo) ||
        hasMultiLinePromo ||
        (!hasRunSweep && !isStandardPromoBenefitPreset(rawPromo));
      const hasInfoDetail = typeof item.infoSourceDetail === 'string';
      const needsSiblingSourceUpdate =
        !hasRunSiblingSweep && shouldMigrateApplicantInfoSourceToSibling(item);
      if (
        !needsMahromPromoRename &&
        !needsPromoUpdate &&
        hasInfoDetail &&
        !needsSiblingSourceUpdate
      ) {
        return item;
      }
      appsChanged = true;
      return {
        ...item,
        promoName: needsMahromPromoRename
          ? PROMO_MAHROM_ALUMNI_NAME
          : item.promoName,
        promoBenefit: needsPromoUpdate
          ? needsKeluargaJauh70Update
            ? PROMO_KELUARGA_JAUH_BENEFIT
            : isLegacyPromoBenefit(rawPromo)
              ? DEFAULT_PROMO_BENEFIT
              : rawPromo.slice(0, 150)
          : item.promoBenefit,
        infoSource: needsSiblingSourceUpdate
          ? SIBLING_INFO_SOURCE
          : item.infoSource,
        infoSourceDetail: hasInfoDetail ? item.infoSourceDetail : '',
      };
    });
    if (appsChanged) {
      writeStoredApplicants(nextApps);
    }

    const leads = readStoredLeads();
    let leadsChanged = false;
    const nextLeads = leads.map((item) => {
      const hasInfoDetail = typeof item.infoSourceDetail === 'string';
      const needsSiblingSourceUpdate =
        !hasRunSiblingSweep && shouldMigrateLeadInfoSourceToSibling(item);
      const needsMahromInterestRename = shouldMigrateMahromAlumniPromo(
        item.promoInterest
      );
      if (
        hasInfoDetail &&
        !needsSiblingSourceUpdate &&
        !needsMahromInterestRename
      ) {
        return item;
      }
      leadsChanged = true;
      return {
        ...item,
        infoSource: needsSiblingSourceUpdate
          ? SIBLING_INFO_SOURCE
          : item.infoSource,
        infoSourceDetail: hasInfoDetail ? item.infoSourceDetail : '',
        promoInterest: needsMahromInterestRename
          ? PROMO_MAHROM_ALUMNI_NAME
          : item.promoInterest,
      };
    });
    if (leadsChanged) {
      writeStoredLeads(nextLeads);
    }

    if (!hasRunSweep) {
      localStorage.setItem(LOCAL_PROMO60_MIGRATED_KEY, 'true');
    }
    if (!hasRunSiblingSweep) {
      localStorage.setItem(LOCAL_SIBLING_MIGRATED_KEY, 'true');
    }
    localStorage.setItem(LOCAL_KELUARGA_JAUH_70_KEY, 'true');
    localStorage.setItem(LOCAL_MAHROM_ALUMNI_KEY, 'true');
  } catch {
    // Ignore storage errors silently
  }
}

export function ensureInitialLocalSeed(): void {
  if (localStorage.getItem(SEEDED_KEY) === 'true') {
    ensureLocalPsbDataMigration();
    return;
  }
  const existingApplicants = readStoredApplicants();
  const existingLeads = readStoredLeads();
  if (existingApplicants.length === 0 && existingLeads.length === 0) {
    seedLocalSampleData(DEFAULT_ACADEMIC_YEAR);
  } else {
    localStorage.setItem(SEEDED_KEY, 'true');
  }
  ensureLocalPsbDataMigration();
}

export function isLocalSeeded(): boolean {
  return localStorage.getItem(SEEDED_KEY) === 'true';
}

export function loadLocalData(): { applicants: Applicant[]; leads: Lead[] } {
  const applicants = readStoredApplicants()
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
    .map(toApplicant);
  const leads = readStoredLeads()
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
    .map(toLead);
  return { applicants, leads };
}

export function createLocalApplicant(
  rawInput: ApplicantFormInput,
  teamName = 'Tim Panitia PSB'
): string {
  const err = validateApplicantInput(rawInput);
  if (err) throw new Error(err);

  const clean = sanitizeApplicantPayload(rawInput);
  const now = Date.now();
  const id = makeId('app');
  const next: StoredApplicant = {
    id,
    ...clean,
    createdBy: 'local_panitia',
    createdByEmail: teamName.slice(0, 80),
    createdAtMs: now,
    updatedAtMs: now,
  };

  const current = readStoredApplicants();
  writeStoredApplicants([next, ...current]);
  return id;
}

export function updateLocalApplicant(
  applicantId: string,
  rawInput: ApplicantFormInput
): void {
  const err = validateApplicantInput(rawInput);
  if (err) throw new Error(err);

  const clean = sanitizeApplicantPayload(rawInput);
  const current = readStoredApplicants();
  const now = Date.now();
  writeStoredApplicants(
    current.map((item) =>
      item.id === applicantId ? { ...item, ...clean, updatedAtMs: now } : item
    )
  );
}

export function updateLocalApplicantStatus(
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
): void {
  if (
    (payload.status === 'ragu' || payload.status === 'mengundurkan_diri') &&
    payload.statusReason.trim().length < 3
  ) {
    throw new Error(
      payload.status === 'ragu'
        ? 'Alasan ragu-ragu wajib diisi minimal 3 karakter.'
        : 'Alasan mengundurkan diri wajib diisi minimal 3 karakter.'
    );
  }

  const current = readStoredApplicants();
  const now = Date.now();
  writeStoredApplicants(
    current.map((item) =>
      item.id === applicantId
        ? {
            ...item,
            status: payload.status,
            statusCategoryReason:
              payload.status === 'ragu' || payload.status === 'mengundurkan_diri'
                ? payload.statusCategoryReason.trim().slice(0, 100)
                : '',
            statusReason:
              payload.status === 'ragu' || payload.status === 'mengundurkan_diri'
                ? payload.statusReason.trim().slice(0, 500)
                : '',
            selectionSchedule: payload.selectionSchedule.trim().slice(0, 80),
            followUpNotes: payload.followUpNotes.trim().slice(0, 500),
            ...(payload.paymentStatus !== undefined
              ? { paymentStatus: normalizePaymentStatus(payload.paymentStatus) }
              : {}),
            ...(payload.registrationFeeAmount !== undefined
              ? {
                  registrationFeeAmount: normalizeRegistrationFee(
                    payload.registrationFeeAmount
                  ),
                }
              : {}),
            ...(payload.reRegistrationDocs !== undefined
              ? {
                  reRegistrationDocs: normalizeReRegistrationDocs(
                    payload.reRegistrationDocs
                  ),
                }
              : {}),
            updatedAtMs: now,
          }
        : item
    )
  );
}

export function updateLocalApplicantReRegistrationDocs(
  applicantId: string,
  reRegistrationDocs: ReRegistrationDocs
): void {
  const current = readStoredApplicants();
  const now = Date.now();
  writeStoredApplicants(
    current.map((item) =>
      item.id === applicantId
        ? {
            ...item,
            reRegistrationDocs: normalizeReRegistrationDocs(reRegistrationDocs),
            updatedAtMs: now,
          }
        : item
    )
  );
}

export function updateLocalApplicantPaymentStatus(
  applicantId: string,
  paymentStatus: PaymentStatus,
  registrationFeeAmount?: number
): void {
  const current = readStoredApplicants();
  const now = Date.now();
  writeStoredApplicants(
    current.map((item) =>
      item.id === applicantId
        ? {
            ...item,
            paymentStatus: normalizePaymentStatus(paymentStatus),
            ...(registrationFeeAmount !== undefined
              ? {
                  registrationFeeAmount: normalizeRegistrationFee(
                    registrationFeeAmount
                  ),
                }
              : {}),
            updatedAtMs: now,
          }
        : item
    )
  );
}

export function updateLocalApplicantAnnualFeePayments(
  applicantId: string,
  payload: {
    annualFeePaidAmount: number;
    annualFeePayments: AnnualFeePaymentEntry[];
    paymentStatus: PaymentStatus;
    internalDiscountScheme?: InternalDiscountScheme;
    internalCustomDiscountAmount?: number;
  }
): void {
  const current = readStoredApplicants();
  const now = Date.now();
  const cleanPayments = normalizeAnnualFeePayments(payload.annualFeePayments);
  const cleanTotal = normalizeAnnualFeeAmount(payload.annualFeePaidAmount);
  const hasScheme = payload.internalDiscountScheme !== undefined;
  const cleanScheme = hasScheme
    ? normalizeInternalDiscountScheme(payload.internalDiscountScheme)
    : undefined;
  const cleanCustomDiscount =
    cleanScheme === 'anak_karyawan'
      ? normalizeAnnualFeeAmount(payload.internalCustomDiscountAmount)
      : 0;

  writeStoredApplicants(
    current.map((item) =>
      item.id === applicantId
        ? {
            ...item,
            annualFeePaidAmount: cleanTotal,
            annualFeePayments: cleanPayments,
            paymentStatus: normalizePaymentStatus(payload.paymentStatus),
            ...(hasScheme
              ? {
                  internalDiscountScheme: cleanScheme,
                  internalCustomDiscountAmount: cleanCustomDiscount,
                }
              : {}),
            updatedAtMs: now,
          }
        : item
    )
  );
}

export function deleteLocalApplicant(applicantId: string): void {
  const current = readStoredApplicants();
  writeStoredApplicants(current.filter((item) => item.id !== applicantId));
}

export function createLocalLead(
  rawInput: LeadFormInput,
  teamName = 'Tim Panitia PSB'
): string {
  const err = validateLeadInput(rawInput);
  if (err) throw new Error(err);

  const clean = sanitizeLeadPayload(rawInput);
  const now = Date.now();
  const id = makeId('lead');
  const next: StoredLead = {
    id,
    ...clean,
    createdBy: 'local_panitia',
    createdByEmail: teamName.slice(0, 80),
    createdAtMs: now,
    updatedAtMs: now,
  };

  const current = readStoredLeads();
  writeStoredLeads([next, ...current]);
  return id;
}

export function updateLocalLead(leadId: string, rawInput: LeadFormInput): void {
  const err = validateLeadInput(rawInput);
  if (err) throw new Error(err);

  const clean = sanitizeLeadPayload(rawInput);
  const current = readStoredLeads();
  const now = Date.now();
  writeStoredLeads(
    current.map((item) =>
      item.id === leadId ? { ...item, ...clean, updatedAtMs: now } : item
    )
  );
}

export function markLocalLeadConverted(
  leadId: string,
  applicantId: string,
  syncFields?: LeadConversionSyncFields
): void {
  const current = readStoredLeads();
  const now = Date.now();
  writeStoredLeads(
    current.map((item) =>
      item.id === leadId
        ? {
            ...item,
            ...(syncFields || {}),
            followUpStatus: 'dikonversi',
            nextFollowUpDate: '',
            convertedApplicantId: applicantId.slice(0, 128),
            updatedAtMs: now,
          }
        : item
    )
  );
}

export function syncLocalExternalApplicantsToLeads(
  teamName = 'Tim Panitia PSB'
): { createdCount: number; convertedCount: number; totalSynced: number } {
  const storedApplicants = readStoredApplicants();
  const storedLeads = readStoredLeads();
  const applicants = storedApplicants.map(toApplicant);
  const leads = storedLeads.map(toLead);

  const plan = computeExternalApplicantLeadSyncPlan(applicants, leads);
  if (plan.totalOps === 0) {
    return { createdCount: 0, convertedCount: 0, totalSynced: 0 };
  }

  const now = Date.now();
  const createdLeads: StoredLead[] = [];
  const applicantLeadLinkMap = new Map<string, string>();

  for (const item of plan.toCreate) {
    const newLeadId = makeId('lead');
    createdLeads.push({
      id: newLeadId,
      ...item.leadInput,
      createdBy: 'local_panitia',
      createdByEmail: teamName.slice(0, 80),
      createdAtMs: now,
      updatedAtMs: now,
    });
    applicantLeadLinkMap.set(item.applicant.id, newLeadId);
  }

  const convertMap = new Map(
    plan.toConvert.map((item) => [
      item.lead.id,
      {
        ...item.syncFields,
        followUpStatus: 'dikonversi' as const,
        nextFollowUpDate: '',
        convertedApplicantId: item.applicant.id.slice(0, 128),
        updatedAtMs: now,
      },
    ])
  );

  for (const link of plan.toLinkApplicant) {
    applicantLeadLinkMap.set(link.applicantId, link.leadId);
  }

  const nextStoredLeads: StoredLead[] = [
    ...createdLeads,
    ...storedLeads.map((l) => {
      const patch = convertMap.get(l.id);
      return patch ? { ...l, ...patch } : l;
    }),
  ];

  const nextStoredApplicants: StoredApplicant[] = storedApplicants.map((a) => {
    const linkedLeadId = applicantLeadLinkMap.get(a.id);
    return linkedLeadId
      ? { ...a, linkedLeadId, updatedAtMs: now }
      : a;
  });

  writeStoredLeads(nextStoredLeads);
  writeStoredApplicants(nextStoredApplicants);

  return {
    createdCount: plan.toCreate.length,
    convertedCount: plan.toConvert.length,
    totalSynced: plan.totalUnsyncedApplicants,
  };
}

export function deleteLocalLead(leadId: string): void {
  const current = readStoredLeads();
  writeStoredLeads(current.filter((item) => item.id !== leadId));
}

export function exportLocalBackupJson(academicYearFilter: string): string {
  const applicants = readStoredApplicants().filter(
    (a) =>
      academicYearFilter === 'ALL' ||
      (a.academicYear || DEFAULT_ACADEMIC_YEAR) === academicYearFilter
  );
  const leads = readStoredLeads().filter(
    (l) =>
      academicYearFilter === 'ALL' ||
      (l.academicYear || DEFAULT_ACADEMIC_YEAR) === academicYearFilter
  );
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      academicYearFilter,
      applicants,
      leads,
    },
    null,
    2
  );
}

export function importLocalBackupJson(jsonText: string): {
  importedApplicants: number;
  importedLeads: number;
  yearsFound: string[];
} {
  const parsed = JSON.parse(jsonText) as {
    applicants?: StoredApplicant[];
    leads?: StoredLead[];
  };
  const incomingApps = Array.isArray(parsed.applicants) ? parsed.applicants : [];
  const incomingLeads = Array.isArray(parsed.leads) ? parsed.leads : [];

  const currentApps = readStoredApplicants();
  const currentLeads = readStoredLeads();

  const appMap = new Map<string, StoredApplicant>();
  currentApps.forEach((a) => appMap.set(a.id, a));
  incomingApps.forEach((a) => {
    if (a && typeof a.id === 'string' && typeof a.fullName === 'string') {
      appMap.set(a.id, {
        ...a,
        academicYear: sanitizeAcademicYear(a.academicYear || DEFAULT_ACADEMIC_YEAR),
      });
    }
  });

  const leadMap = new Map<string, StoredLead>();
  currentLeads.forEach((l) => leadMap.set(l.id, l));
  incomingLeads.forEach((l) => {
    if (l && typeof l.id === 'string' && typeof l.contactName === 'string') {
      leadMap.set(l.id, {
        ...l,
        academicYear: sanitizeAcademicYear(l.academicYear || DEFAULT_ACADEMIC_YEAR),
      });
    }
  });

  const mergedApps = Array.from(appMap.values());
  const mergedLeads = Array.from(leadMap.values());

  writeStoredApplicants(mergedApps);
  writeStoredLeads(mergedLeads);
  localStorage.setItem(SEEDED_KEY, 'true');

  const yearsFound = Array.from(
    new Set([
      ...mergedApps.map((a) => a.academicYear || DEFAULT_ACADEMIC_YEAR),
      ...mergedLeads.map((l) => l.academicYear || DEFAULT_ACADEMIC_YEAR),
    ])
  );

  return {
    importedApplicants: incomingApps.length,
    importedLeads: incomingLeads.length,
    yearsFound,
  };
}

export function seedLocalSampleData(
  academicYear = DEFAULT_ACADEMIC_YEAR
): void {
  const targetYear = sanitizeAcademicYear(academicYear);
  const now = Date.now();
  const sampleApplicants: StoredApplicant[] = [
    {
      id: makeId('app'),
      academicYear: targetYear,
      registrationCode: 'PSB-INT-001',
      fullName: 'Muhammad Farhan Al-Faruq',
      gender: 'Putra',
      track: 'internal_sma',
      targetLevel: 'SMA IT',
      originClass: '9A Putra',
      domicileCity: 'Kota Depok',
      domicileProvince: 'Jawa Barat',
      domicileAddress: 'Jl. Margonda Raya No. 42, Beji',
      originSchoolLevel: 'SMP IT (Internal)',
      originSchoolName: 'SMP IT Darul Hikmah (Internal)',
      promoName: PROMO_MAHROM_ALUMNI_NAME,
      promoBenefit: DEFAULT_PROMO_BENEFIT,
      infoSource: 'Santri Internal Kelas IX',
      parentName: 'H. Ahmad Fauzi',
      parentPhone: '0812-8890-1122',
      status: 'mendaftar',
      statusCategoryReason: '',
      statusReason: '',
      selectionSchedule: '',
      paymentStatus: 'lunas_pendaftaran',
      registrationFeeAmount: 0,
      followUpNotes: 'Berkas rapor kelas 7-8 sudah lengkap, siap lanjut ke SMA IT.',
      linkedLeadId: '',
      registrationDate: '2026-09-12',
      createdBy: 'local_panitia',
      createdByEmail: 'Tim Panitia PSB',
      createdAtMs: now - 50000,
      updatedAtMs: now - 50000,
    },
    {
      id: makeId('app'),
      academicYear: targetYear,
      registrationCode: 'PSB-INT-002',
      fullName: 'Aisyah Humaira Zahra',
      gender: 'Putri',
      track: 'internal_sma',
      targetLevel: 'SMA IT',
      originClass: '9B Putri',
      domicileCity: 'Kota Bogor',
      domicileProvince: 'Jawa Barat',
      domicileAddress: 'Perum Yasmin Sektor VI Blok C2',
      originSchoolLevel: 'SMP IT (Internal)',
      originSchoolName: 'SMP IT Darul Hikmah (Internal)',
      promoName: 'Promo Adik Kandung Santri',
      promoBenefit: DEFAULT_PROMO_BENEFIT,
      infoSource: 'Santri Internal Kelas IX',
      parentName: 'Hj. Siti Rahmawati',
      parentPhone: '0813-4455-7788',
      status: 'ragu',
      statusCategoryReason: 'Menunggu Diskusi Keluarga Besar',
      statusReason:
        'Orang tua masih mendiskusikan pilihan peminatan saintek di SMA IT atau program khusus tahfidz.',
      selectionSchedule: '',
      paymentStatus: 'belum_bayar',
      registrationFeeAmount: 0,
      followUpNotes:
        'Dijadwalkan konsultasi kurikulum SMA IT dengan Wakil Kurikulum pekan ini.',
      linkedLeadId: '',
      registrationDate: '2026-10-08',
      createdBy: 'local_panitia',
      createdByEmail: 'Tim Panitia PSB',
      createdAtMs: now - 40000,
      updatedAtMs: now - 40000,
    },
    {
      id: makeId('app'),
      academicYear: targetYear,
      registrationCode: 'PSB-INT-003',
      fullName: 'Zaidan Hakim Pratama',
      gender: 'Putra',
      track: 'internal_sma',
      targetLevel: 'SMA IT',
      originClass: '9C Putra',
      domicileCity: 'Jakarta Selatan',
      domicileProvince: 'DKI Jakarta',
      domicileAddress: 'Jl. Kebagusan Dalam No. 18, Pasar Minggu',
      originSchoolLevel: 'SMP IT (Internal)',
      originSchoolName: 'SMP IT Darul Hikmah (Internal)',
      promoName: 'Promo Hafalan 1 Juz atau Juara 123',
      promoBenefit: DEFAULT_PROMO_BENEFIT,
      infoSource: 'Santri Internal Kelas IX',
      parentName: 'Budi Santoso, S.T.',
      parentPhone: '0811-2233-9900',
      status: 'diterima',
      statusCategoryReason: '',
      statusReason: '',
      selectionSchedule: 'Lulus Seleksi Gelombang 1',
      paymentStatus: 'lunas_daftar_ulang',
      registrationFeeAmount: 0,
      followUpNotes: 'Hafalan 8 juz terverifikasi, sudah konfirmasi daftar ulang.',
      linkedLeadId: '',
      registrationDate: '2026-10-21',
      createdBy: 'local_panitia',
      createdByEmail: 'Tim Panitia PSB',
      createdAtMs: now - 30000,
      updatedAtMs: now - 30000,
    },
    {
      id: makeId('app'),
      academicYear: targetYear,
      registrationCode: 'PSB-EKS-101',
      fullName: 'Naufal Dzaki Ramadhan',
      gender: 'Putra',
      track: 'eksternal_smp',
      targetLevel: 'SMP IT',
      originClass: '-',
      domicileCity: 'Kota Bandung',
      domicileProvince: 'Jawa Barat',
      domicileAddress: 'Komplek Antapani Mas Blok D-11',
      originSchoolLevel: 'SD / MI',
      originSchoolName: 'SDIT Al-Falah Bandung',
      promoName: 'Promo September',
      promoBenefit: DEFAULT_PROMO_BENEFIT,
      infoSource: 'Media Sosial (IG / TikTok / YouTube)',
      parentName: 'Rizky Ramadhan',
      parentPhone: '0856-7711-2200',
      status: 'mendaftar',
      statusCategoryReason: '',
      statusReason: '',
      selectionSchedule: 'Menunggu Verifikasi Berkas',
      paymentStatus: 'lunas_pendaftaran',
      registrationFeeAmount: 150000,
      followUpNotes:
        'Baru melunasi biaya formulir pendaftaran awal tahun, perlu kirim panduan tes masuk.',
      linkedLeadId: '',
      registrationDate: '2026-09-24',
      createdBy: 'local_panitia',
      createdByEmail: 'Tim Panitia PSB',
      createdAtMs: now - 20000,
      updatedAtMs: now - 20000,
    },
    {
      id: makeId('app'),
      academicYear: targetYear,
      registrationCode: 'PSB-EKS-102',
      fullName: 'Khansa Nabila Putri',
      gender: 'Putri',
      track: 'eksternal_sma',
      targetLevel: 'SMA IT',
      originClass: '-',
      domicileCity: 'Kota Bekasi',
      domicileProvince: 'Jawa Barat',
      domicileAddress: 'Jl. Kemang Pratama 2 No. 9',
      originSchoolLevel: 'SMP / MTs (Eksternal)',
      originSchoolName: 'SMPN 2 Kota Bekasi',
      promoName: 'Promo Putra Daerah dan Priangan Timur',
      promoBenefit: DEFAULT_PROMO_BENEFIT,
      infoSource: 'Website Pesantren',
      parentName: 'Dr. Hendra Wijaya',
      parentPhone: '0817-9900-3344',
      status: 'mengundurkan_diri',
      statusCategoryReason: 'Diterima di Sekolah Negeri / Unggulan Lain',
      statusReason:
        'Calon santri diterima jalur prestasi di SMAN unggulan dekat rumah orang tua di Bekasi.',
      selectionSchedule: '',
      paymentStatus: 'belum_bayar',
      registrationFeeAmount: DEFAULT_REGISTRATION_FEE,
      followUpNotes:
        'Wali santri sudah mengonfirmasi pengunduran diri dengan baik melalui telepon.',
      linkedLeadId: '',
      registrationDate: '2026-11-05',
      createdBy: 'local_panitia',
      createdByEmail: 'Tim Panitia PSB',
      createdAtMs: now - 10000,
      updatedAtMs: now - 10000,
    },
    {
      id: makeId('app'),
      academicYear: targetYear,
      registrationCode: 'PSB-EKS-103',
      fullName: 'Safira Azzahra',
      gender: 'Putri',
      track: 'eksternal_smp',
      targetLevel: 'SMP IT',
      originClass: '-',
      domicileCity: 'Kab. Tangerang',
      domicileProvince: 'Banten',
      domicileAddress: 'BSD City Cluster The Zora Blok B5',
      originSchoolLevel: 'SD / MI',
      originSchoolName: 'MI Pembangunan UIN Jakarta',
      promoName: 'Promo Adik Kandung Santri',
      promoBenefit: DEFAULT_PROMO_BENEFIT,
      infoSource: 'Saudara Kandung Santri',
      parentName: 'Ibu Ratna Dewi',
      parentPhone: '0812-3400-5678',
      status: 'tes_seleksi',
      statusCategoryReason: '',
      statusReason: '',
      selectionSchedule: 'Minggu, 20 Des 2026 · 09.00 WIB',
      paymentStatus: 'lunas_pendaftaran',
      registrationFeeAmount: 0,
      followUpNotes:
        'Adik dari santri kelas 10 SMA IT; orang tua meminta jadwal tes offline.',
      linkedLeadId: '',
      registrationDate: '2026-12-03',
      createdBy: 'local_panitia',
      createdByEmail: 'Tim Panitia PSB',
      createdAtMs: now - 5000,
      updatedAtMs: now - 5000,
    },
  ];

  const sampleLeads: StoredLead[] = [
    {
      id: makeId('lead'),
      academicYear: targetYear,
      contactName: 'Bapak Irfan Maulana',
      phone: '0813-9090-4545',
      leadCategory: 'kontak_baru',
      childName: 'Raffi Al-Ghifari',
      childGender: 'Putra',
      targetLevel: 'SMP IT',
      track: 'eksternal_smp',
      domicileCity: 'Kota Tangerang Selatan',
      originSchoolName: 'SDN Pondok Aren 03',
      infoSource: 'Media Sosial (IG / TikTok / YouTube)',
      promoInterest: '',
      existingSantriRef: '',
      inquirySummary:
        'Menanyakan rincian uang pangkal, SPP bulanan asrama, dan kuota kamar putra SMP IT.',
      followUpStatus: 'sudah_diinfo',
      nextFollowUpDate: new Date().toISOString().slice(0, 10),
      convertedApplicantId: '',
      createdBy: 'local_panitia',
      createdByEmail: 'Tim Panitia PSB',
      createdAtMs: now - 30000,
      updatedAtMs: now - 30000,
    },
    {
      id: makeId('lead'),
      academicYear: targetYear,
      contactName: 'Ibu Nisa Kurniawati',
      phone: '0852-1122-3344',
      leadCategory: 'kontak_lama_bertanya',
      childName: 'Salma Khoirunnisa',
      childGender: 'Putri',
      targetLevel: 'SMA IT',
      track: 'eksternal_sma',
      domicileCity: 'Kota Cirebon',
      originSchoolName: 'MTsN 1 Kota Cirebon',
      infoSource: 'Roadshow / Kunjungan Sekolah',
      promoInterest: '',
      existingSantriRef: '',
      inquirySummary:
        'Pernah bertanya saat kunjungan sekolah tahun lalu, kini menghubungi kembali untuk menanyakan syarat pendaftaran SMA.',
      followUpStatus: 'berminat',
      nextFollowUpDate: '2026-12-20',
      convertedApplicantId: '',
      createdBy: 'local_panitia',
      createdByEmail: 'Tim Panitia PSB',
      createdAtMs: now - 20000,
      updatedAtMs: now - 20000,
    },
    {
      id: makeId('lead'),
      academicYear: targetYear,
      contactName: 'H. Ahmad Fauzi',
      phone: '0812-8890-1122',
      leadCategory: 'wali_santri_mendaftar_kembali',
      childName: 'Nayla Salsabila',
      childGender: 'Putri',
      targetLevel: 'SMP IT',
      track: 'eksternal_smp',
      domicileCity: 'Kota Depok',
      originSchoolName: 'SDIT Nurul Fikri Depok',
      infoSource: 'Saudara Kandung Santri',
      promoInterest: '',
      existingSantriRef: 'Wali dari M. Farhan Al-Faruq (Kelas 9A Putra)',
      inquirySummary:
        'Wali santri existing mendaftarkan adik perempuannya masuk SMP IT dan meminta info jadwal kunjungan.',
      followUpStatus: 'sudah_diinfo',
      nextFollowUpDate: '',
      convertedApplicantId: '',
      createdBy: 'local_panitia',
      createdByEmail: 'Tim Panitia PSB',
      createdAtMs: now - 10000,
      updatedAtMs: now - 10000,
    },
  ];

  const existingApps = readStoredApplicants();
  const existingLeads = readStoredLeads();
  writeStoredApplicants([...sampleApplicants, ...existingApps]);
  writeStoredLeads([...sampleLeads, ...existingLeads]);
  localStorage.setItem(SEEDED_KEY, 'true');
}
