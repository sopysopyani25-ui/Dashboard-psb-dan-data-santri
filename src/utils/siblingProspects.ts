import {
  Applicant,
  ApplicantFormInput,
  estimateSiblingPsbYears,
  estimateSiblingPsbYearsFromGrade,
  Gender,
  getCurrentActiveAcademicYearInfo,
  getDefaultPromoBenefitForName,
  normalizeYoungerSiblings,
  PROMO_MAHROM_ALUMNI_NAME,
  RegistrationTrack,
  SIBLING_INFO_SOURCE,
  TargetLevel,
} from '../types/psb';
import { ActiveStudent } from '../types/santri';

export type SiblingProspectStatus =
  | 'belum_dihubungi'
  | 'sudah_dihubungi'
  | 'akan_daftar'
  | 'tidak_lanjut';

export const SIBLING_PROSPECT_STATUS_OPTIONS: SiblingProspectStatus[] = [
  'belum_dihubungi',
  'sudah_dihubungi',
  'akan_daftar',
  'tidak_lanjut',
];

export const SIBLING_PROSPECT_STATUS_LABELS: Record<
  SiblingProspectStatus,
  string
> = {
  belum_dihubungi: 'Belum Dihubungi',
  sudah_dihubungi: 'Sudah Dihubungi',
  akan_daftar: 'Akan Daftar',
  tidak_lanjut: 'Tidak Lanjut',
};

export interface SiblingFollowUpRecord {
  prospectKey: string;
  stableKey?: string;
  targetYear: string;
  targetLevel: TargetLevel;
  siblingName: string;
  status: SiblingProspectStatus;
  actualGrade?: string;
  actualGradeOverridden?: boolean;
  updatedAtMs?: number;
  updatedBy: string;
}

export interface SiblingProspectItem {
  prospectKey: string;
  stableKey: string;
  targetYear: string;
  targetLevel: TargetLevel;
  track: RegistrationTrack;
  siblingName: string;
  siblingGender: Gender;
  hasExplicitGender: boolean;
  birthYear: string;
  educationLabel: string;
  actualGrade?: string;
  isVerifiedGrade?: boolean;
  notes: string;
  sourceType: 'santri_aktif' | 'pendaftar_psb';
  kakakName: string;
  kakakMetaLabel: string;
  kakakUnitLabel: string;
  parentName: string;
  parentPhone: string;
  domicileCity: string;
  domicileProvince: string;
  domicileAddress: string;
  followUpStatus: SiblingProspectStatus;
}

function normalizeText(val: string | undefined | null): string {
  return (val || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizePhoneLast8(phone: string | undefined | null): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length < 6) return '';
  return digits.slice(-8);
}

function slugifyId(val: string): string {
  return (val || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function buildStableSiblingKey(
  siblingName: string,
  parentPhone: string,
  parentName: string
): string {
  const sibSlug = slugifyId(siblingName).slice(0, 36) || 'adik';
  const familySlug =
    normalizePhoneLast8(parentPhone) || slugifyId(parentName).slice(0, 24) || 'wali';
  return `${sibSlug}__${familySlug}`;
}

export function buildCanonicalSiblingRecordKey(
  siblingName: string,
  parentPhone: string,
  parentName: string
): string {
  return `sib_${buildStableSiblingKey(siblingName, parentPhone, parentName)}`.slice(
    0,
    100
  );
}

export function findMatchingFollowUpKeys(
  followUpRecords: Record<string, SiblingFollowUpRecord>,
  primaryName: string,
  parentPhone: string,
  parentName: string
): string[] {
  const canonicalKey = buildCanonicalSiblingRecordKey(
    primaryName,
    parentPhone,
    parentName
  );
  const normSib = normalizeText(primaryName);
  const sibPhone = normalizePhoneLast8(parentPhone);
  const parentSlug = slugifyId(normalizeText(parentName)).slice(0, 12);

  const keys = new Set<string>();
  if (followUpRecords[canonicalKey]) {
    keys.add(canonicalKey);
  }
  if (!normSib) return Array.from(keys);

  for (const [key, record] of Object.entries(followUpRecords)) {
    if (!record) continue;
    if (key === canonicalKey || record.stableKey === canonicalKey) {
      keys.add(key);
      continue;
    }
    const recName = normalizeText(record.siblingName);
    if (!recName || recName !== normSib) continue;

    const phoneMatch = Boolean(
      sibPhone &&
        (key.includes(sibPhone) || (record.stableKey || '').includes(sibPhone))
    );
    const parentMatch = Boolean(
      parentSlug &&
        (key.includes(parentSlug) ||
          (record.stableKey || '').includes(parentSlug))
    );

    if (phoneMatch || parentMatch || (!sibPhone && !parentSlug)) {
      keys.add(key);
    }
  }
  return Array.from(keys);
}

export function findFollowUpRecord(
  followUpRecords: Record<string, SiblingFollowUpRecord>,
  primaryName: string,
  parentPhone: string,
  parentName: string,
  fallbackProspectKey?: string
): SiblingFollowUpRecord | undefined {
  const canonicalKey = buildCanonicalSiblingRecordKey(
    primaryName,
    parentPhone,
    parentName
  );
  const matchingKeys = findMatchingFollowUpKeys(
    followUpRecords,
    primaryName,
    parentPhone,
    parentName
  );

  const candidates: Array<{ key: string; record: SiblingFollowUpRecord }> = [];
  const seen = new Set<string>();
  const addCandidate = (k?: string) => {
    if (!k || seen.has(k)) return;
    const rec = followUpRecords[k];
    if (!rec) return;
    seen.add(k);
    candidates.push({ key: k, record: rec });
  };

  addCandidate(canonicalKey);
  for (const k of matchingKeys) {
    addCandidate(k);
  }
  addCandidate(fallbackProspectKey);

  if (candidates.length === 0) return undefined;

  candidates.sort((a, b) => {
    const timeA = a.record.updatedAtMs || 0;
    const timeB = b.record.updatedAtMs || 0;
    if (timeB !== timeA) return timeB - timeA;

    const canonicalA = a.key === canonicalKey || Boolean(a.record.stableKey) ? 1 : 0;
    const canonicalB = b.key === canonicalKey || Boolean(b.record.stableKey) ? 1 : 0;
    if (canonicalB !== canonicalA) return canonicalB - canonicalA;

    const overrideA = a.record.actualGradeOverridden ? 1 : 0;
    const overrideB = b.record.actualGradeOverridden ? 1 : 0;
    if (overrideB !== overrideA) return overrideB - overrideA;

    const gradeA = a.record.actualGrade ? 1 : 0;
    const gradeB = b.record.actualGrade ? 1 : 0;
    return gradeB - gradeA;
  });

  return candidates[0]?.record;
}

export function buildSiblingProspectKey(
  targetYear: string,
  targetLevel: TargetLevel,
  siblingName: string,
  parentPhone: string,
  parentName: string
): string {
  const yrSlug = targetYear.replace(/[^0-9]/g, '');
  const lvlSlug = targetLevel === 'SMP IT' ? 'smp' : 'sma';
  const sibSlug = slugifyId(siblingName).slice(0, 36) || 'adik';
  const familySlug =
    normalizePhoneLast8(parentPhone) || slugifyId(parentName).slice(0, 24) || 'wali';
  return `${yrSlug}_${lvlSlug}_${sibSlug}_${familySlug}`.slice(0, 100);
}

export function normalizeIndonesianWaNumber(rawPhone: string): string {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (digits.length < 8) return '';
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function buildSiblingWhatsAppUrl(item: SiblingProspectItem): string {
  const waNumber = normalizeIndonesianWaNumber(item.parentPhone);
  if (!waNumber) return '';
  const parentLabel = item.parentName.trim() || 'Wali Santri';
  const message = `Assalamu'alaikum Bapak/Ibu ${parentLabel}, semoga senantiasa dalam keadaan sehat. Kami dari Panitia PSB SMP IT - SMA IT Ummul Quro Tasikmalaya izin mengingatkan bahwa ananda ${item.siblingName} (adik dari ${item.kakakName}) sudah memasuki jadwal pendaftaran PSB TA ${item.targetYear} untuk jenjang ${item.targetLevel}. Tersedia program khusus Promo Adik Kandung/Mahrom Alumni. Apakah berkenan kami kirimkan informasi jadwal pendaftaran?`;
  return `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
}

export function buildSiblingApplicantInitialValues(
  item: SiblingProspectItem
): Partial<ApplicantFormInput> {
  const promoName = PROMO_MAHROM_ALUMNI_NAME;
  return {
    academicYear: item.targetYear,
    fullName: item.siblingName,
    gender: item.siblingGender,
    track: item.track,
    targetLevel: item.targetLevel,
    originSchoolLevel:
      item.targetLevel === 'SMP IT' ? 'SD / MI' : 'SMP / MTs (Eksternal)',
    originSchoolName: '',
    domicileCity: item.domicileCity,
    domicileProvince: item.domicileProvince || 'Jawa Barat',
    domicileAddress: item.domicileAddress,
    parentName: item.parentName,
    parentPhone: item.parentPhone,
    promoName,
    promoBenefit: getDefaultPromoBenefitForName(promoName),
    infoSource: SIBLING_INFO_SOURCE,
    infoSourceDetail: `${item.kakakName} (${item.kakakUnitLabel})`,
    followUpNotes: `Prospek adik santri dari ${item.kakakName} (${item.kakakMetaLabel}).${item.notes ? ` Catatan: ${item.notes}` : ''}`,
  };
}

export const MIN_SIBLING_PROSPECT_START_YEAR = Math.max(
  2027,
  getCurrentActiveAcademicYearInfo().psbStartYear
);

function parseYearStart(year: string): number {
  const m = (year || '').match(/^(\d{4})\/\d{4}$/);
  return m ? Number(m[1]) : 0;
}

export function isEligibleSiblingTargetYear(
  year: string | undefined | null
): boolean {
  return parseYearStart(year || '') >= MIN_SIBLING_PROSPECT_START_YEAR;
}

export function parseFlexibleTargetYear(raw: string | undefined | null): string {
  const cleaned = (raw || '').trim();
  if (!cleaned) return '';
  const slashMatch = cleaned.match(/(\d{4})\s*[-/]\s*(\d{4})/);
  if (slashMatch) {
    const y1 = Number(slashMatch[1]);
    const y2 = Number(slashMatch[2]);
    if (y1 >= 2020 && y1 <= 2050 && y2 === y1 + 1) {
      return `${y1}/${y2}`;
    }
  }
  const singleYearMatch = cleaned.match(/\b(20\d{2})\b/);
  if (singleYearMatch) {
    const y1 = Number(singleYearMatch[1]);
    if (y1 >= 2020 && y1 <= 2050) {
      return `${y1}/${y1 + 1}`;
    }
  }
  return '';
}

function inferTargetLevelFromEducation(educationLevel: string, notes: string): TargetLevel {
  const combined = `${educationLevel} ${notes}`.toLowerCase();
  if (
    /\b(smp|mts|tsanawiyah|kelas\s*[789]|kls\s*[789]|siap\s*sma)\b/.test(
      combined
    )
  ) {
    return 'SMA IT';
  }
  return 'SMP IT';
}

function extractBirthYearFromNotes(notes: string): string {
  const m = (notes || '').match(/\blahir\s+(19\d{2}|20\d{2})\b/i);
  return m ? m[1] : '';
}

function inferGenderFromNotes(notes: string, fallbackGender: Gender): {
  gender: Gender;
  hasExplicit: boolean;
} {
  const text = (notes || '').toLowerCase();
  if (/\b(laki-laki|putra|ikhwan|cowok)\b|\(\s*l\s*\)/.test(text)) {
    return { gender: 'Putra', hasExplicit: true };
  }
  if (/\b(perempuan|putri|akhwat|cewek)\b|\(\s*p\s*\)/.test(text)) {
    return { gender: 'Putri', hasExplicit: true };
  }
  return { gender: fallbackGender, hasExplicit: false };
}

function isAlreadyRegisteredInTa(
  siblingName: string,
  parentPhone: string,
  parentName: string,
  targetYear: string,
  allApplicants: Applicant[]
): boolean {
  const normSib = normalizeText(siblingName);
  if (!normSib) return false;
  const sibFirstWord = normSib.split(' ')[0] || '';
  const sibPhone = normalizePhoneLast8(parentPhone);
  const normParent = normalizeText(parentName);

  return allApplicants.some((app) => {
    if (app.academicYear !== targetYear) return false;
    const normApp = normalizeText(app.fullName);
    if (!normApp) return false;
    if (normApp === normSib) return true;

    const appPhone = normalizePhoneLast8(app.parentPhone);
    const appParent = normalizeText(app.parentName);
    const sameFamily =
      (sibPhone && appPhone && sibPhone === appPhone) ||
      (normParent && appParent && normParent === appParent);

    if (!sameFamily) return false;
    if (normApp.includes(normSib) || normSib.includes(normApp)) return true;
    const appFirstWord = normApp.split(' ')[0] || '';
    return (
      sibFirstWord.length >= 4 &&
      appFirstWord === sibFirstWord
    );
  });
}

function parseExtraSiblingLinesFromNotes(
  notes: string
): Array<{
  name: string;
  gender: 'L' | 'P' | '';
  birthYear: string;
  notes: string;
}> {
  if (!notes) return [];
  const results: Array<{
    name: string;
    gender: 'L' | 'P' | '';
    birthYear: string;
    notes: string;
  }> = [];
  const parts = notes.split('|');
  for (const part of parts) {
    const trimmed = part.trim();
    const match = trimmed.match(
      /^Adik\s*#\d+\s*:\s*([^,(]+?)(?:\s*\((L|P)\))?(?:,\s*lahir\s*(\d{4}))?(?:,\s*Siap\s*SMP\s*TA\s*\d{4}\/\d{4})?(?:\s*-\s*(.+))?$/i
    );
    if (match) {
      const name = match[1].trim();
      const genderRaw = (match[2] || '').toUpperCase();
      const gender: 'L' | 'P' | '' =
        genderRaw === 'L' ? 'L' : genderRaw === 'P' ? 'P' : '';
      const birthYear = match[3] || '';
      const note = (match[4] || '').trim();
      if (name.length >= 2 && /^\d{4}$/.test(birthYear)) {
        results.push({ name, gender, birthYear, notes: note });
      }
    }
  }
  return results;
}

const STATUS_SORT_ORDER: Record<SiblingProspectStatus, number> = {
  belum_dihubungi: 0,
  akan_daftar: 1,
  sudah_dihubungi: 2,
  tidak_lanjut: 3,
};

export function buildSiblingProspectsForYear(params: {
  selectedAcademicYear: string;
  allStudents: ActiveStudent[];
  allApplicants: Applicant[];
  followUpRecords: Record<string, SiblingFollowUpRecord>;
}): SiblingProspectItem[] {
  const {
    selectedAcademicYear,
    allStudents,
    allApplicants,
    followUpRecords,
  } = params;
  const isAllYears = selectedAcademicYear === 'ALL';

  const applicantsById = new Map<string, Applicant>();
  for (const app of allApplicants) {
    applicantsById.set(app.id, app);
  }

  // Keep only the latest AcademicYear record per unique ActiveStudent so promoted students don't duplicate
  const latestStudentByIdentity = new Map<string, ActiveStudent>();
  const sortedStudents = [...allStudents].sort(
    (a, b) => parseYearStart(b.academicYear) - parseYearStart(a.academicYear)
  );
  for (const student of sortedStudents) {
    const identityKey = student.sourceApplicantId
      ? `app_${student.sourceApplicantId}`
      : `nis_${normalizeText(student.nis)}_${normalizeText(student.fullName)}`;
    if (!latestStudentByIdentity.has(identityKey)) {
      latestStudentByIdentity.set(identityKey, student);
    }
  }

  const dedupMap = new Map<string, SiblingProspectItem>();

  const upsertProspect = (candidate: SiblingProspectItem) => {
    if (!isEligibleSiblingTargetYear(candidate.targetYear)) {
      return;
    }
    if (
      isAlreadyRegisteredInTa(
        candidate.siblingName,
        candidate.parentPhone,
        candidate.parentName,
        candidate.targetYear,
        allApplicants
      )
    ) {
      return;
    }

    const familyKey =
      normalizePhoneLast8(candidate.parentPhone) ||
      normalizeText(candidate.parentName);
    const dedupKey = `${candidate.targetYear}__${candidate.targetLevel}__${normalizeText(candidate.siblingName)}__${familyKey}`;
    const existing = dedupMap.get(dedupKey);
    if (!existing) {
      dedupMap.set(dedupKey, candidate);
      return;
    }

    // Merge richest metadata (prefer Santri Aktif kakak label + Applicant birthYear/gender/domicile)
    const preferExistingSource = existing.sourceType === 'santri_aktif';
    dedupMap.set(dedupKey, {
      ...existing,
      prospectKey: preferExistingSource
        ? existing.prospectKey
        : candidate.prospectKey,
      stableKey: existing.stableKey || candidate.stableKey,
      sourceType: preferExistingSource
        ? existing.sourceType
        : candidate.sourceType,
      kakakName: preferExistingSource
        ? existing.kakakName
        : candidate.kakakName,
      kakakMetaLabel: preferExistingSource
        ? existing.kakakMetaLabel
        : candidate.kakakMetaLabel,
      kakakUnitLabel: preferExistingSource
        ? existing.kakakUnitLabel
        : candidate.kakakUnitLabel,
      siblingGender: existing.hasExplicitGender
        ? existing.siblingGender
        : candidate.hasExplicitGender
          ? candidate.siblingGender
          : existing.siblingGender,
      hasExplicitGender:
        existing.hasExplicitGender || candidate.hasExplicitGender,
      birthYear: existing.birthYear || candidate.birthYear,
      educationLabel:
        candidate.isVerifiedGrade && candidate.educationLabel
          ? candidate.educationLabel
          : existing.isVerifiedGrade && existing.educationLabel
            ? existing.educationLabel
            : existing.birthYear
              ? existing.educationLabel || candidate.educationLabel
              : candidate.educationLabel || existing.educationLabel,
      actualGrade: candidate.actualGrade || existing.actualGrade,
      isVerifiedGrade: Boolean(candidate.isVerifiedGrade || existing.isVerifiedGrade),
      notes: existing.notes || candidate.notes,
      domicileCity: existing.domicileCity || candidate.domicileCity,
      domicileProvince: existing.domicileProvince || candidate.domicileProvince,
      domicileAddress: existing.domicileAddress || candidate.domicileAddress,
      parentPhone: existing.parentPhone || candidate.parentPhone,
      parentName: existing.parentName || candidate.parentName,
      followUpStatus:
        existing.followUpStatus !== 'belum_dihubungi'
          ? existing.followUpStatus
          : candidate.followUpStatus,
    });
  };

  const resolveStatus = (
    prospectKey: string,
    stableKey: string,
    studentStatus?: ActiveStudent['siblingFollowUpStatus'],
    matchedRecord?: SiblingFollowUpRecord
  ): SiblingProspectStatus => {
    if (matchedRecord && SIBLING_PROSPECT_STATUS_OPTIONS.includes(matchedRecord.status)) {
      return matchedRecord.status;
    }
    const saved = followUpRecords[stableKey] || followUpRecords[prospectKey];
    if (saved) return saved.status;
    if (studentStatus === 'sudah_difollow_up') return 'sudah_dihubungi';
    if (studentStatus === 'sudah_daftar') return 'akan_daftar';
    return 'belum_dihubungi';
  };

  // 1. Collect from Active Students (Santri Aktif)
  for (const student of latestStudentByIdentity.values()) {
    const linkedApp = student.sourceApplicantId
      ? applicantsById.get(student.sourceApplicantId)
      : undefined;
    const kakakUnitLabel = `${student.unitLevel} · ${student.className}`;
    const kakakMetaLabel = `${student.gradeLevel} · ${student.className} (${student.unitLevel})`;

    const primaryName = (student.siblingName || '').trim();
    if (primaryName.length >= 2 && student.siblingFollowUpStatus !== 'tidak_ada') {
      const matchedLinkedSib = linkedApp
        ? normalizeYoungerSiblings(linkedApp.youngerSiblings).find(
            (s) => normalizeText(s.name) === normalizeText(primaryName)
          )
        : undefined;

      const savedRecord = findFollowUpRecord(
        followUpRecords,
        primaryName,
        student.guardianPhone,
        student.guardianName
      );
      const stableKey = buildCanonicalSiblingRecordKey(
        primaryName,
        student.guardianPhone,
        student.guardianName
      );

      const hasSavedOverride = Boolean(
        savedRecord &&
          (savedRecord.actualGradeOverridden || savedRecord.actualGrade)
      );
      const effectiveActualGrade = hasSavedOverride
        ? savedRecord?.actualGrade?.trim() || undefined
        : matchedLinkedSib?.actualGrade ||
          (student.siblingEducationLevel &&
          estimateSiblingPsbYearsFromGrade(student.siblingEducationLevel)
            ? student.siblingEducationLevel
            : undefined);

      const gradeEst = effectiveActualGrade
        ? estimateSiblingPsbYearsFromGrade(effectiveActualGrade)
        : null;

      const birthYear =
        matchedLinkedSib?.birthYear ||
        extractBirthYearFromNotes(student.siblingNotes);
      const est = (!gradeEst && birthYear) ? estimateSiblingPsbYears(birthYear) : null;

      const explicitGender: Gender | null =
        matchedLinkedSib?.gender === 'L'
          ? 'Putra'
          : matchedLinkedSib?.gender === 'P'
            ? 'Putri'
            : null;
      const noteGender = inferGenderFromNotes(
        `${student.siblingEducationLevel} ${student.siblingNotes}`,
        student.gender
      );
      const resolvedGender = explicitGender || noteGender.gender;
      const hasExplicitGender = Boolean(explicitGender) || noteGender.hasExplicit;

      const pushStudentTarget = (
        targetYear: string,
        targetLevel: TargetLevel,
        customEducationLabel?: string,
        customActualGrade?: string,
        isVerified?: boolean
      ) => {
        const prospectKey = buildSiblingProspectKey(
          targetYear,
          targetLevel,
          primaryName,
          student.guardianPhone,
          student.guardianName
        );
        upsertProspect({
          prospectKey,
          stableKey,
          targetYear,
          targetLevel,
          track: targetLevel === 'SMP IT' ? 'eksternal_smp' : 'eksternal_sma',
          siblingName: primaryName,
          siblingGender: resolvedGender,
          hasExplicitGender,
          birthYear,
          educationLabel:
            customEducationLabel ||
            est?.estimatedSdGradeLabel ||
            student.siblingEducationLevel ||
            `Target ${targetLevel}`,
          actualGrade: customActualGrade,
          isVerifiedGrade: Boolean(isVerified),
          notes: student.siblingNotes || '',
          sourceType: 'santri_aktif',
          kakakName: student.fullName,
          kakakMetaLabel,
          kakakUnitLabel,
          parentName: student.guardianName,
          parentPhone: student.guardianPhone,
          domicileCity: linkedApp?.domicileCity || student.originRegion || '',
          domicileProvince: linkedApp?.domicileProvince || 'Jawa Barat',
          domicileAddress:
            linkedApp?.domicileAddress || student.originSchoolAddress || '',
          followUpStatus: resolveStatus(
            prospectKey,
            stableKey,
            student.siblingFollowUpStatus,
            savedRecord
          ),
        });
      };

      if (gradeEst) {
        if (isAllYears) {
          const fallbackTargetYear =
            gradeEst.defaultTargetYear &&
            isEligibleSiblingTargetYear(gradeEst.defaultTargetYear)
              ? gradeEst.defaultTargetYear
              : gradeEst.smaTargetTa &&
                  isEligibleSiblingTargetYear(gradeEst.smaTargetTa)
                ? gradeEst.smaTargetTa
                : null;
          if (fallbackTargetYear) {
            const fallbackTargetLevel: TargetLevel =
              gradeEst.smpTargetTa === fallbackTargetYear ? 'SMP IT' : 'SMA IT';
            pushStudentTarget(
              fallbackTargetYear,
              fallbackTargetLevel,
              gradeEst.gradeLabel,
              gradeEst.actualGrade,
              true
            );
          }
        } else {
          if (
            gradeEst.smpTargetTa &&
            gradeEst.smpTargetTa === selectedAcademicYear
          ) {
            pushStudentTarget(
              gradeEst.smpTargetTa,
              'SMP IT',
              gradeEst.gradeLabel,
              gradeEst.actualGrade,
              true
            );
          }
          if (
            gradeEst.smaTargetTa &&
            gradeEst.smaTargetTa === selectedAcademicYear
          ) {
            pushStudentTarget(
              gradeEst.smaTargetTa,
              'SMA IT',
              gradeEst.gradeLabel,
              gradeEst.actualGrade,
              true
            );
          }
        }
      } else if (est) {
        if (isAllYears) {
          const allTargetYear =
            est.defaultTargetYear &&
            isEligibleSiblingTargetYear(est.defaultTargetYear)
              ? est.defaultTargetYear
              : est.smaTargetTa && isEligibleSiblingTargetYear(est.smaTargetTa)
                ? est.smaTargetTa
                : null;
          if (allTargetYear) {
            const defaultLvl: TargetLevel =
              allTargetYear === est.smaTargetTa ? 'SMA IT' : 'SMP IT';
            pushStudentTarget(allTargetYear, defaultLvl);
          }
        } else {
          if (est.smpTargetTa && est.smpTargetTa === selectedAcademicYear) {
            pushStudentTarget(est.smpTargetTa, 'SMP IT');
          }
          if (est.smaTargetTa && est.smaTargetTa === selectedAcademicYear) {
            pushStudentTarget(est.smaTargetTa, 'SMA IT');
          }
        }
      } else {
        const targetYear = parseFlexibleTargetYear(student.siblingTargetYear);
        if (targetYear && (isAllYears || targetYear === selectedAcademicYear)) {
          const targetLevel = inferTargetLevelFromEducation(
            student.siblingEducationLevel,
            student.siblingNotes
          );
          pushStudentTarget(targetYear, targetLevel);
        }
      }
    }

    // Parse any extra "Adik #2: ..." entries embedded in siblingNotes
    const extraSibs = parseExtraSiblingLinesFromNotes(student.siblingNotes);
    for (const extra of extraSibs) {
      const extraSaved = findFollowUpRecord(
        followUpRecords,
        extra.name,
        student.guardianPhone,
        student.guardianName
      );
      const extraStableKey = buildCanonicalSiblingRecordKey(
        extra.name,
        student.guardianPhone,
        student.guardianName
      );
      const hasExtraOverride = Boolean(
        extraSaved &&
          (extraSaved.actualGradeOverridden || extraSaved.actualGrade)
      );
      const effectiveExtraGrade = hasExtraOverride
        ? extraSaved?.actualGrade?.trim() || undefined
        : undefined;
      const extraGradeEst = effectiveExtraGrade
        ? estimateSiblingPsbYearsFromGrade(effectiveExtraGrade)
        : null;
      const est = (!extraGradeEst && extra.birthYear)
        ? estimateSiblingPsbYears(extra.birthYear)
        : null;
      if (!extraGradeEst && !est) continue;

      const gender: Gender =
        extra.gender === 'P'
          ? 'Putri'
          : extra.gender === 'L'
            ? 'Putra'
            : student.gender;
      const hasExplicitGender = extra.gender === 'L' || extra.gender === 'P';

      const pushExtra = (
        targetYear: string,
        targetLevel: TargetLevel,
        customEducationLabel?: string,
        customActualGrade?: string,
        isVerified?: boolean
      ) => {
        const prospectKey = buildSiblingProspectKey(
          targetYear,
          targetLevel,
          extra.name,
          student.guardianPhone,
          student.guardianName
        );
        upsertProspect({
          prospectKey,
          stableKey: extraStableKey,
          targetYear,
          targetLevel,
          track: targetLevel === 'SMP IT' ? 'eksternal_smp' : 'eksternal_sma',
          siblingName: extra.name,
          siblingGender: gender,
          hasExplicitGender,
          birthYear: extra.birthYear,
          educationLabel:
            customEducationLabel ||
            est?.estimatedSdGradeLabel ||
            `Target ${targetLevel}`,
          actualGrade: customActualGrade,
          isVerifiedGrade: Boolean(isVerified),
          notes: extra.notes,
          sourceType: 'santri_aktif',
          kakakName: student.fullName,
          kakakMetaLabel,
          kakakUnitLabel,
          parentName: student.guardianName,
          parentPhone: student.guardianPhone,
          domicileCity: linkedApp?.domicileCity || student.originRegion || '',
          domicileProvince: linkedApp?.domicileProvince || 'Jawa Barat',
          domicileAddress:
            linkedApp?.domicileAddress || student.originSchoolAddress || '',
          followUpStatus: resolveStatus(
            prospectKey,
            extraStableKey,
            undefined,
            extraSaved
          ),
        });
      };

      if (extraGradeEst) {
        if (isAllYears) {
          const fallbackTargetYear =
            extraGradeEst.defaultTargetYear &&
            isEligibleSiblingTargetYear(extraGradeEst.defaultTargetYear)
              ? extraGradeEst.defaultTargetYear
              : extraGradeEst.smaTargetTa &&
                  isEligibleSiblingTargetYear(extraGradeEst.smaTargetTa)
                ? extraGradeEst.smaTargetTa
                : null;
          if (fallbackTargetYear) {
            const fallbackTargetLevel: TargetLevel =
              extraGradeEst.smpTargetTa === fallbackTargetYear
                ? 'SMP IT'
                : 'SMA IT';
            pushExtra(
              fallbackTargetYear,
              fallbackTargetLevel,
              extraGradeEst.gradeLabel,
              extraGradeEst.actualGrade,
              true
            );
          }
        } else {
          if (
            extraGradeEst.smpTargetTa &&
            extraGradeEst.smpTargetTa === selectedAcademicYear
          ) {
            pushExtra(
              extraGradeEst.smpTargetTa,
              'SMP IT',
              extraGradeEst.gradeLabel,
              extraGradeEst.actualGrade,
              true
            );
          }
          if (
            extraGradeEst.smaTargetTa &&
            extraGradeEst.smaTargetTa === selectedAcademicYear
          ) {
            pushExtra(
              extraGradeEst.smaTargetTa,
              'SMA IT',
              extraGradeEst.gradeLabel,
              extraGradeEst.actualGrade,
              true
            );
          }
        }
      } else if (est) {
        if (isAllYears) {
          const allTargetYear =
            est.defaultTargetYear &&
            isEligibleSiblingTargetYear(est.defaultTargetYear)
              ? est.defaultTargetYear
              : est.smaTargetTa && isEligibleSiblingTargetYear(est.smaTargetTa)
                ? est.smaTargetTa
                : null;
          if (allTargetYear) {
            const defaultLvl: TargetLevel =
              allTargetYear === est.smaTargetTa ? 'SMA IT' : 'SMP IT';
            pushExtra(allTargetYear, defaultLvl);
          }
        } else {
          if (est.smpTargetTa && est.smpTargetTa === selectedAcademicYear) {
            pushExtra(est.smpTargetTa, 'SMP IT');
          }
          if (est.smaTargetTa && est.smaTargetTa === selectedAcademicYear) {
            pushExtra(est.smaTargetTa, 'SMA IT');
          }
        }
      }
    }
  }

  // 2. Collect from PSB Applicants (youngerSiblings based on KK)
  for (const app of allApplicants) {
    const siblings = normalizeYoungerSiblings(app.youngerSiblings);
    if (siblings.length === 0) continue;

    const kakakUnitLabel =
      app.track === 'internal_sma' && app.originClass && app.originClass !== '-'
        ? `${app.targetLevel} · ${app.originClass}`
        : `${app.targetLevel} · PSB TA ${app.academicYear}`;
    const kakakMetaLabel =
      app.track === 'internal_sma' && app.originClass && app.originClass !== '-'
        ? `Pendaftar ${app.targetLevel} (${app.originClass}) · TA ${app.academicYear}`
        : `Pendaftar ${app.targetLevel} · TA ${app.academicYear}`;

    for (const sib of siblings) {
      if (sib.name.trim().length < 2) {
        continue;
      }
      const sibSaved = findFollowUpRecord(
        followUpRecords,
        sib.name,
        app.parentPhone,
        app.parentName
      );
      const sibStableKey = buildCanonicalSiblingRecordKey(
        sib.name,
        app.parentPhone,
        app.parentName
      );
      const hasSibOverride = Boolean(
        sibSaved && (sibSaved.actualGradeOverridden || sibSaved.actualGrade)
      );
      const effectiveGrade = hasSibOverride
        ? sibSaved?.actualGrade?.trim() || undefined
        : sib.actualGrade;
      const gradeEst = effectiveGrade
        ? estimateSiblingPsbYearsFromGrade(effectiveGrade)
        : null;
      const est = (!gradeEst && /^\d{4}$/.test(sib.birthYear))
        ? estimateSiblingPsbYears(sib.birthYear)
        : null;
      if (!gradeEst && !est) continue;

      const resolvedGender: Gender =
        sib.gender === 'P'
          ? 'Putri'
          : sib.gender === 'L'
            ? 'Putra'
            : app.gender;
      const hasExplicitGender = sib.gender === 'L' || sib.gender === 'P';

      const pushApplicantSib = (
        targetYear: string,
        targetLevel: TargetLevel,
        customEducationLabel?: string,
        customActualGrade?: string,
        isVerified?: boolean
      ) => {
        const prospectKey = buildSiblingProspectKey(
          targetYear,
          targetLevel,
          sib.name,
          app.parentPhone,
          app.parentName
        );
        upsertProspect({
          prospectKey,
          stableKey: sibStableKey,
          targetYear,
          targetLevel,
          track: targetLevel === 'SMP IT' ? 'eksternal_smp' : 'eksternal_sma',
          siblingName: sib.name,
          siblingGender: resolvedGender,
          hasExplicitGender,
          birthYear: sib.birthYear,
          educationLabel:
            customEducationLabel ||
            est?.estimatedSdGradeLabel ||
            `Lahir ${sib.birthYear}`,
          actualGrade: customActualGrade,
          isVerifiedGrade: Boolean(isVerified),
          notes: sib.notes || '',
          sourceType: 'pendaftar_psb',
          kakakName: app.fullName,
          kakakMetaLabel,
          kakakUnitLabel,
          parentName: app.parentName,
          parentPhone: app.parentPhone,
          domicileCity: app.domicileCity || '',
          domicileProvince: app.domicileProvince || 'Jawa Barat',
          domicileAddress: app.domicileAddress || '',
          followUpStatus: resolveStatus(
            prospectKey,
            sibStableKey,
            undefined,
            sibSaved
          ),
        });
      };

      if (gradeEst) {
        if (isAllYears) {
          const fallbackTargetYear =
            gradeEst.defaultTargetYear &&
            isEligibleSiblingTargetYear(gradeEst.defaultTargetYear)
              ? gradeEst.defaultTargetYear
              : gradeEst.smaTargetTa &&
                  isEligibleSiblingTargetYear(gradeEst.smaTargetTa)
                ? gradeEst.smaTargetTa
                : null;
          if (fallbackTargetYear) {
            const fallbackTargetLevel: TargetLevel =
              gradeEst.smpTargetTa === fallbackTargetYear ? 'SMP IT' : 'SMA IT';
            pushApplicantSib(
              fallbackTargetYear,
              fallbackTargetLevel,
              gradeEst.gradeLabel,
              gradeEst.actualGrade,
              true
            );
          }
        } else {
          if (
            gradeEst.smpTargetTa &&
            gradeEst.smpTargetTa === selectedAcademicYear
          ) {
            pushApplicantSib(
              gradeEst.smpTargetTa,
              'SMP IT',
              gradeEst.gradeLabel,
              gradeEst.actualGrade,
              true
            );
          }
          if (
            gradeEst.smaTargetTa &&
            gradeEst.smaTargetTa === selectedAcademicYear
          ) {
            pushApplicantSib(
              gradeEst.smaTargetTa,
              'SMA IT',
              gradeEst.gradeLabel,
              gradeEst.actualGrade,
              true
            );
          }
        }
      } else if (est) {
        if (isAllYears) {
          const allTargetYear =
            est.defaultTargetYear &&
            isEligibleSiblingTargetYear(est.defaultTargetYear)
              ? est.defaultTargetYear
              : est.smaTargetTa && isEligibleSiblingTargetYear(est.smaTargetTa)
                ? est.smaTargetTa
                : null;
          if (allTargetYear) {
            const defaultLvl: TargetLevel =
              allTargetYear === est.smaTargetTa ? 'SMA IT' : 'SMP IT';
            pushApplicantSib(allTargetYear, defaultLvl);
          }
        } else {
          if (est.smpTargetTa && est.smpTargetTa === selectedAcademicYear) {
            pushApplicantSib(est.smpTargetTa, 'SMP IT');
          }
          if (est.smaTargetTa && est.smaTargetTa === selectedAcademicYear) {
            pushApplicantSib(est.smaTargetTa, 'SMA IT');
          }
        }
      }
    }
  }

  return Array.from(dedupMap.values()).sort((a, b) => {
    const statusDiff =
      STATUS_SORT_ORDER[a.followUpStatus] - STATUS_SORT_ORDER[b.followUpStatus];
    if (statusDiff !== 0) return statusDiff;
    const yearDiff = parseYearStart(a.targetYear) - parseYearStart(b.targetYear);
    if (yearDiff !== 0) return yearDiff;
    return a.siblingName.localeCompare(b.siblingName);
  });
}

export interface SiblingYearSummary {
  year: string;
  total: number;
  smpCount: number;
  smaCount: number;
  belumDihubungi: number;
  sudahDihubungi: number;
  akanDaftar: number;
  tidakLanjut: number;
}

export interface SiblingProspectRecapResult {
  allYearsTotal: number;
  yearSummaries: SiblingYearSummary[];
  unscheduledStudentSiblingsCount: number;
}

export function buildSiblingProspectRecap(params: {
  allStudents: ActiveStudent[];
  allApplicants: Applicant[];
  followUpRecords: Record<string, SiblingFollowUpRecord>;
}): SiblingProspectRecapResult {
  const { allStudents, allApplicants, followUpRecords } = params;
  const candidateYears = new Set<string>();

  const latestStudentByIdentity = new Map<string, ActiveStudent>();
  const sortedStudents = [...allStudents].sort(
    (a, b) => parseYearStart(b.academicYear) - parseYearStart(a.academicYear)
  );
  for (const student of sortedStudents) {
    const identityKey = student.sourceApplicantId
      ? `app_${student.sourceApplicantId}`
      : `nis_${normalizeText(student.nis)}_${normalizeText(student.fullName)}`;
    if (!latestStudentByIdentity.has(identityKey)) {
      latestStudentByIdentity.set(identityKey, student);
    }
  }

  let unscheduledStudentSiblingsCount = 0;

  for (const student of latestStudentByIdentity.values()) {
    const primaryName = (student.siblingName || '').trim();
    if (primaryName.length >= 2 && student.siblingFollowUpStatus !== 'tidak_ada') {
      const savedRecord = findFollowUpRecord(
        followUpRecords,
        primaryName,
        student.guardianPhone,
        student.guardianName
      );
      const hasSavedOverride = Boolean(
        savedRecord &&
          (savedRecord.actualGradeOverridden || savedRecord.actualGrade)
      );
      const effectiveActualGrade = hasSavedOverride
        ? savedRecord?.actualGrade?.trim() || undefined
        : student.siblingEducationLevel &&
            estimateSiblingPsbYearsFromGrade(student.siblingEducationLevel)
          ? student.siblingEducationLevel
          : undefined;

      const gradeEst = effectiveActualGrade
        ? estimateSiblingPsbYearsFromGrade(effectiveActualGrade)
        : null;

      if (gradeEst) {
        if (gradeEst.smpTargetTa && isEligibleSiblingTargetYear(gradeEst.smpTargetTa)) {
          candidateYears.add(gradeEst.smpTargetTa);
        }
        if (gradeEst.smaTargetTa && isEligibleSiblingTargetYear(gradeEst.smaTargetTa)) {
          candidateYears.add(gradeEst.smaTargetTa);
        }
      } else {
        const birthYear = extractBirthYearFromNotes(student.siblingNotes);
        const est = birthYear ? estimateSiblingPsbYears(birthYear) : null;
        const flexYear = parseFlexibleTargetYear(student.siblingTargetYear);
        if (est) {
          if (est.smpTargetTa && isEligibleSiblingTargetYear(est.smpTargetTa)) {
            candidateYears.add(est.smpTargetTa);
          }
          if (est.smaTargetTa && isEligibleSiblingTargetYear(est.smaTargetTa)) {
            candidateYears.add(est.smaTargetTa);
          }
        } else if (flexYear) {
          if (isEligibleSiblingTargetYear(flexYear)) {
            candidateYears.add(flexYear);
          }
        } else if (!student.sourceApplicantId) {
          unscheduledStudentSiblingsCount += 1;
        }
      }
    }

    const extraSibs = parseExtraSiblingLinesFromNotes(student.siblingNotes);
    for (const extra of extraSibs) {
      const extraSaved = findFollowUpRecord(
        followUpRecords,
        extra.name,
        student.guardianPhone,
        student.guardianName
      );
      const hasExtraOverride = Boolean(
        extraSaved &&
          (extraSaved.actualGradeOverridden || extraSaved.actualGrade)
      );
      const effectiveExtraGrade = hasExtraOverride
        ? extraSaved?.actualGrade?.trim() || undefined
        : undefined;
      const extraGradeEst = effectiveExtraGrade
        ? estimateSiblingPsbYearsFromGrade(effectiveExtraGrade)
        : null;

      if (extraGradeEst) {
        if (
          extraGradeEst.smpTargetTa &&
          isEligibleSiblingTargetYear(extraGradeEst.smpTargetTa)
        ) {
          candidateYears.add(extraGradeEst.smpTargetTa);
        }
        if (
          extraGradeEst.smaTargetTa &&
          isEligibleSiblingTargetYear(extraGradeEst.smaTargetTa)
        ) {
          candidateYears.add(extraGradeEst.smaTargetTa);
        }
      } else {
        const est = estimateSiblingPsbYears(extra.birthYear);
        if (!est) continue;
        if (est.smpTargetTa && isEligibleSiblingTargetYear(est.smpTargetTa)) {
          candidateYears.add(est.smpTargetTa);
        }
        if (est.smaTargetTa && isEligibleSiblingTargetYear(est.smaTargetTa)) {
          candidateYears.add(est.smaTargetTa);
        }
      }
    }
  }

  for (const app of allApplicants) {
    const siblings = normalizeYoungerSiblings(app.youngerSiblings);
    for (const sib of siblings) {
      if (sib.name.trim().length < 2) continue;
      const sibSaved = findFollowUpRecord(
        followUpRecords,
        sib.name,
        app.parentPhone,
        app.parentName
      );
      const hasSibOverride = Boolean(
        sibSaved && (sibSaved.actualGradeOverridden || sibSaved.actualGrade)
      );
      const effectiveGrade = hasSibOverride
        ? sibSaved?.actualGrade?.trim() || undefined
        : sib.actualGrade;
      const gradeEst = effectiveGrade
        ? estimateSiblingPsbYearsFromGrade(effectiveGrade)
        : null;

      if (gradeEst) {
        if (gradeEst.smpTargetTa && isEligibleSiblingTargetYear(gradeEst.smpTargetTa)) {
          candidateYears.add(gradeEst.smpTargetTa);
        }
        if (gradeEst.smaTargetTa && isEligibleSiblingTargetYear(gradeEst.smaTargetTa)) {
          candidateYears.add(gradeEst.smaTargetTa);
        }
      } else if (/^\d{4}$/.test(sib.birthYear)) {
        const est = estimateSiblingPsbYears(sib.birthYear);
        if (!est) continue;
        if (est.smpTargetTa && isEligibleSiblingTargetYear(est.smpTargetTa)) {
          candidateYears.add(est.smpTargetTa);
        }
        if (est.smaTargetTa && isEligibleSiblingTargetYear(est.smaTargetTa)) {
          candidateYears.add(est.smaTargetTa);
        }
      }
    }
  }

  const sortedYears = Array.from(candidateYears).sort(
    (a, b) => parseYearStart(a) - parseYearStart(b)
  );

  const yearSummaries: SiblingYearSummary[] = [];
  for (const yr of sortedYears) {
    const list = buildSiblingProspectsForYear({
      selectedAcademicYear: yr,
      allStudents,
      allApplicants,
      followUpRecords,
    });
    if (list.length === 0) continue;
    const summary: SiblingYearSummary = {
      year: yr,
      total: list.length,
      smpCount: 0,
      smaCount: 0,
      belumDihubungi: 0,
      sudahDihubungi: 0,
      akanDaftar: 0,
      tidakLanjut: 0,
    };
    for (const item of list) {
      if (item.targetLevel === 'SMP IT') summary.smpCount += 1;
      else summary.smaCount += 1;
      if (item.followUpStatus === 'belum_dihubungi') summary.belumDihubungi += 1;
      else if (item.followUpStatus === 'sudah_dihubungi') summary.sudahDihubungi += 1;
      else if (item.followUpStatus === 'akan_daftar') summary.akanDaftar += 1;
      else summary.tidakLanjut += 1;
    }
    yearSummaries.push(summary);
  }

  const allDefaultProspects = buildSiblingProspectsForYear({
    selectedAcademicYear: 'ALL',
    allStudents,
    allApplicants,
    followUpRecords,
  });

  return {
    allYearsTotal: allDefaultProspects.length,
    yearSummaries,
    unscheduledStudentSiblingsCount,
  };
}
