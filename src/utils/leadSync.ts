import { Timestamp } from 'firebase/firestore';
import {
  Applicant,
  DEFAULT_ACADEMIC_YEAR,
  Gender,
  Lead,
  LeadFormInput,
  RegistrationTrack,
  SIBLING_INFO_SOURCE,
  TargetLevel,
} from '../types/psb';
import { sanitizeLeadPayload, sanitizePhone } from './validation';

export interface ApplicantLeadSyncSource {
  id?: string;
  academicYear: string;
  registrationCode?: string;
  fullName: string;
  gender: Gender;
  track: RegistrationTrack;
  targetLevel: TargetLevel;
  domicileCity: string;
  originSchoolName: string;
  infoSource: string;
  infoSourceDetail?: string;
  promoName: string;
  parentName: string;
  parentPhone: string;
  linkedLeadId?: string;
  skipAutoLeadSync?: boolean;
  registrationDate?: string;
  createdAt?: Timestamp | null;
}

export function normalizeWhatsAppDigits(raw: string | undefined | null): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('62') && digits.length >= 10) {
    return `0${digits.slice(2)}`;
  }
  if (digits.startsWith('8') && digits.length >= 9) {
    return `0${digits}`;
  }
  return digits;
}

export function areWhatsAppNumbersMatch(
  rawA: string | undefined | null,
  rawB: string | undefined | null
): boolean {
  const a = normalizeWhatsAppDigits(rawA);
  const b = normalizeWhatsAppDigits(rawB);
  if (a.length < 8 || b.length < 8) return false;
  if (a === b) return true;
  if (a.length >= 10 && b.length >= 10) {
    return a.slice(-10) === b.slice(-10);
  }
  return false;
}

export function normalizeLeadSearchText(raw: string | undefined | null): string {
  return (raw || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function areChildNamesCompatible(
  leadChildName: string | undefined | null,
  applicantFullName: string | undefined | null
): boolean {
  const a = normalizeLeadSearchText(leadChildName);
  const b = normalizeLeadSearchText(applicantFullName);
  if (!a || !b) return true;
  if (a === b) return true;
  if (a.includes(b) || b.includes(a)) return true;

  const tokensA = a.split(' ').filter((t) => t.length >= 3);
  const tokensB = new Set(b.split(' ').filter((t) => t.length >= 3));
  return tokensA.some((t) => tokensB.has(t));
}

export function findMatchingLeadForApplicant(
  leads: Lead[],
  applicant: ApplicantLeadSyncSource,
  existingApplicantIds?: Set<string>
): Lead | null {
  const targetYear = (applicant.academicYear || DEFAULT_ACADEMIC_YEAR).trim();
  const targetName = normalizeLeadSearchText(applicant.fullName);
  const hasName = targetName.length >= 2;
  const hasPhone = normalizeWhatsAppDigits(applicant.parentPhone).length >= 8;

  if (!hasName && !hasPhone) return null;

  const sameYearLeads = leads.filter(
    (l) => (l.academicYear || DEFAULT_ACADEMIC_YEAR).trim() === targetYear
  );

  let bestLead: Lead | null = null;
  let bestScore = -1;

  for (const lead of sameYearLeads) {
    const leadChild = normalizeLeadSearchText(lead.childName);
    const nameMatch = hasName && leadChild.length >= 2 && leadChild === targetName;
    const phoneMatch =
      hasPhone && areWhatsAppNumbersMatch(lead.phone, applicant.parentPhone);

    if (!nameMatch && !phoneMatch) continue;

    // Protect sibling leads that were already converted to a DIFFERENT applicant
    if (
      lead.followUpStatus === 'dikonversi' &&
      lead.convertedApplicantId &&
      applicant.id &&
      lead.convertedApplicantId !== applicant.id &&
      (!existingApplicantIds || existingApplicantIds.has(lead.convertedApplicantId)) &&
      !areChildNamesCompatible(lead.childName, applicant.fullName)
    ) {
      continue;
    }

    const isUnconverted = lead.followUpStatus !== 'dikonversi';
    const childCompatible = areChildNamesCompatible(
      lead.childName,
      applicant.fullName
    );

    let score = -1;
    if (isUnconverted && nameMatch && phoneMatch) {
      score = 100;
    } else if (isUnconverted && nameMatch) {
      score = 90;
    } else if (isUnconverted && phoneMatch && childCompatible) {
      score = 80;
    } else if (isUnconverted && phoneMatch && !leadChild) {
      score = 75;
    } else if (!isUnconverted && nameMatch && phoneMatch) {
      score = 60;
    } else if (!isUnconverted && nameMatch) {
      score = 50;
    } else if (!isUnconverted && phoneMatch && childCompatible) {
      score = 40;
    } else if (isUnconverted && phoneMatch) {
      score = 30;
    }

    if (score > bestScore) {
      bestScore = score;
      bestLead = lead;
    }
  }

  return bestLead;
}

function resolveApplicantInputDate(applicant: ApplicantLeadSyncSource): string {
  const regDate = (applicant.registrationDate || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(regDate)) {
    return regDate;
  }
  if (
    applicant.createdAt &&
    typeof applicant.createdAt.toMillis === 'function'
  ) {
    return new Date(applicant.createdAt.toMillis()).toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

export function buildAutoLeadFromApplicant(
  applicant: ApplicantLeadSyncSource,
  applicantId: string
): LeadFormInput {
  const isSiblingOrAlumni =
    applicant.infoSource === SIBLING_INFO_SOURCE ||
    applicant.promoName.toLowerCase().includes('adik') ||
    applicant.promoName.toLowerCase().includes('alumni');

  const inputDate = resolveApplicantInputDate(applicant);
  const promoInterest =
    applicant.promoName && applicant.promoName !== 'Reguler / Tanpa Promo'
      ? applicant.promoName
      : '';

  const codeNote = applicant.registrationCode?.trim()
    ? ` (${applicant.registrationCode.trim()})`
    : '';

  const safePhone = sanitizePhone(applicant.parentPhone || '');
  const normalizedPhone = safePhone.length >= 6 ? safePhone : '000000';
  const contactName =
    (applicant.parentName || '').trim().length >= 2
      ? applicant.parentName.trim()
      : (applicant.fullName || '').trim().length >= 2
        ? applicant.fullName.trim()
        : 'Wali Santri';

  return {
    academicYear: applicant.academicYear || DEFAULT_ACADEMIC_YEAR,
    contactName,
    phone: normalizedPhone,
    leadCategory: isSiblingOrAlumni
      ? 'wali_santri_mendaftar_kembali'
      : 'kontak_baru',
    childName: applicant.fullName,
    childGender: applicant.gender,
    targetLevel: applicant.targetLevel,
    track: applicant.track,
    domicileCity: applicant.domicileCity,
    originSchoolName: applicant.originSchoolName,
    infoSource: applicant.infoSource,
    infoSourceDetail: applicant.infoSourceDetail || '',
    promoInterest,
    existingSantriRef:
      isSiblingOrAlumni && applicant.infoSourceDetail
        ? applicant.infoSourceDetail.trim()
        : '',
    inquirySummary: `Walk-in / Langsung daftar melalui form PSB${codeNote}`,
    followUpStatus: 'dikonversi',
    nextFollowUpDate: '',
    convertedApplicantId: applicantId.slice(0, 128),
    isAutoFromRegistration: true,
    leadInputDate: inputDate,
  };
}

export interface LeadConversionSyncFields {
  childName?: string;
  originSchoolName?: string;
  domicileCity?: string;
  infoSource?: string;
  infoSourceDetail?: string;
  targetLevel?: Lead['targetLevel'];
  track?: Lead['track'];
  leadInputDate?: string;
}

export function buildConvertedLeadSyncFields(
  existingLead: Lead,
  applicant: ApplicantLeadSyncSource
): LeadConversionSyncFields {
  const patch: LeadConversionSyncFields = {};

  if (!existingLead.childName?.trim() && applicant.fullName.trim()) {
    patch.childName = applicant.fullName.trim().slice(0, 120);
  }
  if (
    !existingLead.originSchoolName?.trim() &&
    applicant.originSchoolName.trim()
  ) {
    patch.originSchoolName = applicant.originSchoolName.trim().slice(0, 120);
  }
  if (!existingLead.domicileCity?.trim() && applicant.domicileCity.trim()) {
    patch.domicileCity = applicant.domicileCity.trim().slice(0, 80);
  }
  if (!existingLead.infoSource?.trim() && applicant.infoSource.trim()) {
    patch.infoSource = applicant.infoSource.trim().slice(0, 80);
  }
  if (
    !(existingLead.infoSourceDetail || '').trim() &&
    (applicant.infoSourceDetail || '').trim()
  ) {
    patch.infoSourceDetail = (applicant.infoSourceDetail || '')
      .trim()
      .slice(0, 150);
  }
  const inputDate = resolveApplicantInputDate(applicant);
  if (!existingLead.leadInputDate?.trim() && inputDate) {
    patch.leadInputDate = inputDate;
  }
  if (applicant.track !== 'internal_sma') {
    patch.track = applicant.track;
    patch.targetLevel = applicant.targetLevel;
  }

  return patch;
}

export interface ExternalApplicantLeadSyncPlan {
  toCreate: Array<{
    applicant: Applicant;
    leadInput: LeadFormInput;
  }>;
  toConvert: Array<{
    lead: Lead;
    applicant: Applicant;
    syncFields: LeadConversionSyncFields;
  }>;
  toLinkApplicant: Array<{
    applicantId: string;
    leadId: string;
  }>;
  totalExternalEligible: number;
  totalUnsyncedApplicants: number;
  totalOps: number;
}

export function computeExternalApplicantLeadSyncPlan(
  applicants: Applicant[],
  leads: Lead[]
): ExternalApplicantLeadSyncPlan {
  const externalEligible = applicants.filter(
    (a) =>
      (a.track === 'eksternal_smp' || a.track === 'eksternal_sma') &&
      a.skipAutoLeadSync !== true
  );

  const existingApplicantIds = new Set(applicants.map((a) => a.id));
  const workingLeads: Lead[] = leads.map((l) => ({ ...l }));

  const toCreate: ExternalApplicantLeadSyncPlan['toCreate'] = [];
  const toConvert: ExternalApplicantLeadSyncPlan['toConvert'] = [];
  const toLinkApplicant: ExternalApplicantLeadSyncPlan['toLinkApplicant'] = [];
  let totalUnsyncedApplicants = 0;

  for (const app of externalEligible) {
    const linkedMatch =
      workingLeads.find((l) => l.convertedApplicantId === app.id) ||
      (app.linkedLeadId
        ? workingLeads.find((l) => l.id === app.linkedLeadId)
        : undefined) ||
      null;

    const matchedLead =
      linkedMatch ||
      findMatchingLeadForApplicant(workingLeads, app, existingApplicantIds);

    if (matchedLead) {
      const needsLeadUpdate =
        matchedLead.followUpStatus !== 'dikonversi' ||
        matchedLead.convertedApplicantId !== app.id;
      const needsApplicantLink = app.linkedLeadId !== matchedLead.id;

      if (needsLeadUpdate) {
        totalUnsyncedApplicants += 1;
        const syncFields = buildConvertedLeadSyncFields(matchedLead, app);
        toConvert.push({ lead: matchedLead, applicant: app, syncFields });
        matchedLead.followUpStatus = 'dikonversi';
        matchedLead.nextFollowUpDate = '';
        matchedLead.convertedApplicantId = app.id;
        Object.assign(matchedLead, syncFields);
      }

      if (needsApplicantLink) {
        toLinkApplicant.push({ applicantId: app.id, leadId: matchedLead.id });
      }
      continue;
    }

    totalUnsyncedApplicants += 1;
    const rawLead = buildAutoLeadFromApplicant(app, app.id);
    const cleanLead = sanitizeLeadPayload(rawLead);
    toCreate.push({ applicant: app, leadInput: cleanLead });

    workingLeads.push({
      id: `pending_lead_${app.id}`,
      ...cleanLead,
      createdBy: app.createdBy || '',
      createdByEmail: app.createdByEmail || '',
      createdAt: app.createdAt || null,
      updatedAt: app.updatedAt || null,
    });
  }

  const totalOps = toCreate.length + toConvert.length + toLinkApplicant.length;
  return {
    toCreate,
    toConvert,
    toLinkApplicant,
    totalExternalEligible: externalEligible.length,
    totalUnsyncedApplicants,
    totalOps,
  };
}
