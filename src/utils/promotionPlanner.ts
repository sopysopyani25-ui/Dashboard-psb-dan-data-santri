import {
  Applicant,
  estimateSiblingPsbYears,
  isTransferApplicant,
  normalizeEnrollmentType,
  normalizeTargetGrade,
  normalizeYoungerSiblings,
} from '../types/psb';
import {
  ActiveStudent,
  ActiveStudentFormInput,
  Alumni,
  AlumniFormInput,
  cleanParentOccupation,
  GradeLevel,
} from '../types/santri';
import {
  getAcademicYearStart,
  PAIRED_CYCLE_SANTRI_MIN_START,
} from '../services/academicYearService';
import { UNASSIGNED_ROMBEL } from '../services/rombelService';
import {
  sanitizeActiveStudentPayload,
  sanitizeAlumniPayload,
} from './santriValidation';

export interface PromotionOptions {
  sourceAcademicYear: string;
  targetAcademicYear: string;
  psbSourceAcademicYear: string;
  promoteContinuingGrades: boolean;
  graduateGrade12: boolean;
  graduateGrade9: boolean;
  importAcceptedPsb: boolean;
}

export interface PromotionPlan {
  promotedStudents: Array<{
    fromGrade: GradeLevel;
    toGrade: GradeLevel;
    payload: ActiveStudentFormInput;
  }>;
  graduatedAlumni: Array<{
    fromGrade: GradeLevel;
    payload: AlumniFormInput;
  }>;
  importedFromPsb: Array<{
    applicant: Applicant;
    payload: ActiveStudentFormInput;
  }>;
  skippedStudentsCount: number;
  skippedAlumniCount: number;
  skippedPsbCount: number;
}

function normalizeKey(text: string): string {
  return (text || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizePhoneDigits(phone: string): string {
  return (phone || '').replace(/\D/g, '').slice(-9);
}

function getNextGradeInfo(grade: GradeLevel): {
  nextGrade: GradeLevel;
  fromNum: number;
  toNum: number;
} | null {
  switch (grade) {
    case 'Kelas 7':
      return { nextGrade: 'Kelas 8', fromNum: 7, toNum: 8 };
    case 'Kelas 8':
      return { nextGrade: 'Kelas 9', fromNum: 8, toNum: 9 };
    case 'Kelas 10':
      return { nextGrade: 'Kelas 11', fromNum: 10, toNum: 11 };
    case 'Kelas 11':
      return { nextGrade: 'Kelas 12', fromNum: 11, toNum: 12 };
    default:
      return null;
  }
}

export function deriveGraduationYear(academicYear: string): string {
  const parts = (academicYear || '').split('/');
  if (parts.length === 2 && /^\d{4}$/.test(parts[1])) {
    return parts[1];
  }
  return String(new Date().getFullYear());
}

function buildStudentPayloadFromActive(
  s: ActiveStudent,
  targetAcademicYear: string,
  nextGrade: GradeLevel
): ActiveStudentFormInput {
  return sanitizeActiveStudentPayload({
    academicYear: targetAcademicYear,
    nis: s.nis,
    fullName: s.fullName,
    gender: s.gender,
    unitLevel: s.unitLevel,
    gradeLevel: nextGrade,
    className: UNASSIGNED_ROMBEL,
    dormitoryRoom: s.dormitoryRoom,
    originRegion: s.originRegion,
    originSchool: s.originSchool,
    originSchoolAddress: s.originSchoolAddress,
    guardianName: s.guardianName,
    guardianPhone: s.guardianPhone,
    parentOccupation: s.parentOccupation,
    siblingFollowUpStatus: s.siblingFollowUpStatus || 'tidak_ada',
    siblingName: s.siblingName || '',
    siblingEducationLevel: s.siblingEducationLevel || '',
    siblingTargetYear: s.siblingTargetYear || '',
    siblingNotes: s.siblingNotes || '',
    sourceApplicantId: s.sourceApplicantId || '',
  });
}

function buildAlumniPayloadFromActive(
  s: ActiveStudent,
  graduationYear: string,
  nextDestination: string
): AlumniFormInput {
  return sanitizeAlumniPayload({
    graduationYear,
    lastAcademicYear: s.academicYear,
    nis: s.nis,
    fullName: s.fullName,
    gender: s.gender,
    unitLevel: s.unitLevel,
    lastClassName: s.className,
    originRegion: s.originRegion,
    guardianName: s.guardianName,
    guardianPhone: s.guardianPhone,
    nextDestination,
    notes: '',
    sourceStudentId: s.id,
  });
}

export function buildStudentPayloadFromPsb(
  app: Applicant,
  targetAcademicYear: string,
  matchedSourceStudent: ActiveStudent | undefined,
  usedNisSet: Set<string>,
  overrideGradeLevel?: GradeLevel
): ActiveStudentFormInput {
  const isSmp = app.track === 'eksternal_smp';
  const unitLevel = isSmp ? 'SMP IT' : 'SMA IT';
  const enrollmentType = normalizeEnrollmentType(app.enrollmentType, app.track);
  const isTransfer = isTransferApplicant(app);
  const defaultGradeLevel: GradeLevel = normalizeTargetGrade(
    app.targetGrade,
    app.track,
    enrollmentType
  );
  const gradeLevel: GradeLevel = overrideGradeLevel || defaultGradeLevel;
  const className = UNASSIGNED_ROMBEL;

  const yearCode = targetAcademicYear.slice(2, 4);
  const rawCode = app.registrationCode
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
  let candidateNis = `UQ-${yearCode}-${rawCode}`.slice(0, 32);
  let seq = 2;
  while (usedNisSet.has(candidateNis)) {
    candidateNis = `UQ-${yearCode}-${rawCode}-${seq}`.slice(0, 32);
    seq += 1;
  }
  usedNisSet.add(candidateNis);

  const validSiblings = normalizeYoungerSiblings(app.youngerSiblings).filter(
    (s) => s.name.length >= 2 && /^\d{4}$/.test(s.birthYear)
  );
  const firstSibling = validSiblings[0];
  const firstEstimate = firstSibling
    ? estimateSiblingPsbYears(firstSibling.birthYear)
    : null;
  const extraSiblingNotes = validSiblings.slice(1).map((sib, idx) => {
    const genderLabel = sib.gender ? ` (${sib.gender})` : '';
    const est = estimateSiblingPsbYears(sib.birthYear);
    const estLabel = est?.smpTargetTa
      ? `, Siap SMP TA ${est.smpTargetTa}`
      : est?.smaTargetTa
        ? `, Siap SMA TA ${est.smaTargetTa}`
        : '';
    const noteLabel = sib.notes ? ` - ${sib.notes}` : '';
    return `Adik #${idx + 2}: ${sib.name}${genderLabel}, lahir ${sib.birthYear}${estLabel}${noteLabel}`;
  });
  const combinedSiblingNotes = [firstSibling?.notes || '', ...extraSiblingNotes]
    .filter((line) => line.trim().length > 0)
    .join(' | ');
  const hasMatchedSibling =
    Boolean(matchedSourceStudent) &&
    matchedSourceStudent?.siblingFollowUpStatus !== 'tidak_ada' &&
    Boolean(
      matchedSourceStudent?.siblingName || matchedSourceStudent?.siblingNotes
    );

  return sanitizeActiveStudentPayload({
    academicYear: targetAcademicYear,
    nis: candidateNis,
    fullName: app.fullName,
    gender: app.gender,
    unitLevel,
    gradeLevel,
    className,
    dormitoryRoom: matchedSourceStudent?.dormitoryRoom || '',
    originRegion: app.domicileCity || 'Tasikmalaya',
    originSchool:
      app.originSchoolName ||
      (app.track === 'internal_sma'
        ? 'SMP IT Ummul Quro Tasikmalaya'
        : 'Sekolah Asal PSB'),
    originSchoolAddress: app.domicileAddress || app.domicileCity || '-',
    guardianName: app.parentName || matchedSourceStudent?.guardianName || '-',
    guardianPhone:
      app.parentPhone || matchedSourceStudent?.guardianPhone || '0812000000',
    parentOccupation: cleanParentOccupation(
      matchedSourceStudent?.parentOccupation
    ),
    siblingFollowUpStatus:
      validSiblings.length > 0
        ? 'potensial_psb'
        : hasMatchedSibling
          ? matchedSourceStudent?.siblingFollowUpStatus || 'tidak_ada'
          : 'tidak_ada',
    siblingName:
      firstSibling?.name ||
      (hasMatchedSibling ? matchedSourceStudent?.siblingName || '' : ''),
    siblingEducationLevel:
      firstSibling && firstEstimate
        ? firstEstimate.isBelowSmpAge
          ? 'SD / MI / TK'
          : 'Siap SMP IT'
        : hasMatchedSibling
          ? matchedSourceStudent?.siblingEducationLevel || ''
          : '',
    siblingTargetYear:
      firstEstimate?.defaultTargetYear ||
      (hasMatchedSibling ? matchedSourceStudent?.siblingTargetYear || '' : ''),
    siblingNotes:
      combinedSiblingNotes ||
      (hasMatchedSibling ? matchedSourceStudent?.siblingNotes || '' : ''),
    sourceApplicantId: app.id,
  });
}

export function buildPromotionPlan(
  options: PromotionOptions,
  allStudents: ActiveStudent[],
  allApplicants: Applicant[],
  allAlumni: Alumni[]
): PromotionPlan {
  const sourceStudents = allStudents.filter(
    (s) => s.academicYear === options.sourceAcademicYear
  );
  const existingTargetStudents = allStudents.filter(
    (s) => s.academicYear === options.targetAcademicYear
  );

  const existingNisInTarget = new Set(
    existingTargetStudents.map((s) => s.nis.toUpperCase())
  );
  const existingSourceAppIdInTarget = new Set(
    existingTargetStudents
      .map((s) => s.sourceApplicantId || '')
      .filter((id) => id.length > 0)
  );
  const existingNamePhoneInTarget = new Set(
    existingTargetStudents.map(
      (s) => `${normalizeKey(s.fullName)}|${normalizePhoneDigits(s.guardianPhone)}`
    )
  );

  const graduationYear = deriveGraduationYear(options.sourceAcademicYear);
  const existingAlumniKeys = new Set(
    allAlumni.map(
      (a) =>
        `${a.graduationYear}|${a.unitLevel}|${a.nis.toUpperCase()}`
    )
  );
  const existingAlumniSourceIds = new Set(
    allAlumni.map((a) => a.sourceStudentId).filter((id) => id.length > 0)
  );

  const promotedStudents: PromotionPlan['promotedStudents'] = [];
  const graduatedAlumni: PromotionPlan['graduatedAlumni'] = [];
  const importedFromPsb: PromotionPlan['importedFromPsb'] = [];

  let skippedStudentsCount = 0;
  let skippedAlumniCount = 0;
  let skippedPsbCount = 0;

  const psbAccepted = allApplicants.filter(
    (a) =>
      a.academicYear === options.psbSourceAcademicYear &&
      a.status === 'diterima'
  );
  const internalAcceptedNames = new Set(
    psbAccepted
      .filter((a) => a.track === 'internal_sma')
      .map((a) => normalizeKey(a.fullName))
  );

  for (const s of sourceStudents) {
    const nextInfo = getNextGradeInfo(s.gradeLevel);
    if (nextInfo) {
      if (!options.promoteContinuingGrades) continue;
      const npKey = `${normalizeKey(s.fullName)}|${normalizePhoneDigits(s.guardianPhone)}`;
      if (
        existingNisInTarget.has(s.nis.toUpperCase()) ||
        existingNamePhoneInTarget.has(npKey)
      ) {
        skippedStudentsCount += 1;
        continue;
      }
      existingNisInTarget.add(s.nis.toUpperCase());
      existingNamePhoneInTarget.add(npKey);
      promotedStudents.push({
        fromGrade: s.gradeLevel,
        toGrade: nextInfo.nextGrade,
        payload: buildStudentPayloadFromActive(
          s,
          options.targetAcademicYear,
          nextInfo.nextGrade
        ),
      });
    } else if (s.gradeLevel === 'Kelas 12' || s.gradeLevel === 'Kelas 9') {
      const shouldGraduate =
        (s.gradeLevel === 'Kelas 12' && options.graduateGrade12) ||
        (s.gradeLevel === 'Kelas 9' && options.graduateGrade9);
      if (!shouldGraduate) continue;

      const alumKey = `${graduationYear}|${s.unitLevel}|${s.nis.toUpperCase()}`;
      if (
        existingAlumniKeys.has(alumKey) ||
        existingAlumniSourceIds.has(s.id)
      ) {
        skippedAlumniCount += 1;
        continue;
      }
      existingAlumniKeys.add(alumKey);
      existingAlumniSourceIds.add(s.id);
      const nextDest =
        s.gradeLevel === 'Kelas 9' &&
        internalAcceptedNames.has(normalizeKey(s.fullName))
          ? 'Lanjut SMA IT Ummul Quro'
          : '';
      graduatedAlumni.push({
        fromGrade: s.gradeLevel,
        payload: buildAlumniPayloadFromActive(s, graduationYear, nextDest),
      });
    }
  }

  if (options.importAcceptedPsb) {
    for (const app of psbAccepted) {
      const npKey = `${normalizeKey(app.fullName)}|${normalizePhoneDigits(app.parentPhone)}`;
      if (
        existingSourceAppIdInTarget.has(app.id) ||
        existingNamePhoneInTarget.has(npKey)
      ) {
        skippedPsbCount += 1;
        continue;
      }
      const matchedPrev =
        app.track === 'internal_sma'
          ? sourceStudents.find(
              (s) =>
                s.gradeLevel === 'Kelas 9' &&
                normalizeKey(s.fullName) === normalizeKey(app.fullName)
            )
          : undefined;
      existingSourceAppIdInTarget.add(app.id);
      existingNamePhoneInTarget.add(npKey);
      importedFromPsb.push({
        applicant: app,
        payload: buildStudentPayloadFromPsb(
          app,
          options.targetAcademicYear,
          matchedPrev,
          existingNisInTarget
        ),
      });
    }
  }

  return {
    promotedStudents,
    graduatedAlumni,
    importedFromPsb,
    skippedStudentsCount,
    skippedAlumniCount,
    skippedPsbCount,
  };
}

export interface PromotionRollbackRecord {
  mode: 'cloud' | 'local';
  sourceYear: string;
  targetYear: string;
  previousActiveYear: string;
  createdStudentIds: string[];
  createdAlumniIds: string[];
  promotedCount: number;
  graduatedCount: number;
  importedPsbCount: number;
  executedAtIso: string;
}

const PROMOTION_ROLLBACK_STORAGE_KEY = 'uq_last_promotion_rollback_v1';

export function isJulyPromotionMonth(date = new Date()): boolean {
  return date.getMonth() === 6;
}

export function loadLastPromotionRollback(
  mode: 'cloud' | 'local'
): PromotionRollbackRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PROMOTION_ROLLBACK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PromotionRollbackRecord;
    if (
      !parsed ||
      parsed.mode !== mode ||
      !Array.isArray(parsed.createdStudentIds) ||
      !Array.isArray(parsed.createdAlumniIds)
    ) {
      return null;
    }
    if (
      parsed.createdStudentIds.length === 0 &&
      parsed.createdAlumniIds.length === 0
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveLastPromotionRollback(
  record: PromotionRollbackRecord
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      PROMOTION_ROLLBACK_STORAGE_KEY,
      JSON.stringify(record)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function clearLastPromotionRollback(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PROMOTION_ROLLBACK_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export const LEGACY_PSB_IMPORT_MAX_START_YEAR = PAIRED_CYCLE_SANTRI_MIN_START; // 2026 (TA 2026/2027 ke bawah)

export type LegacyGradeMode = 'auto' | 'Kelas 7' | 'Kelas 8' | 'Kelas 9';
export type LegacySmaGradeMode = 'auto' | 'Kelas 10' | 'Kelas 11' | 'Kelas 12';

export interface LegacyPsbImportOptions {
  /** Override penempatan kelas SMP IT per TA (default: 'auto' → Kelas 7 reguler / Kelas 8-9 pindahan). */
  smpGradeOverrideByYear?: Record<string, LegacyGradeMode>;
  /** Override penempatan kelas SMA IT per TA (default: 'auto' → Kelas 10 reguler & internal / Kelas 11-12 pindahan). */
  smaGradeOverrideByYear?: Record<string, LegacySmaGradeMode>;
  /** Sertakan pendaftar SMA IT (Internal/Eksternal) TA <= 2026/2027. Default: true (SMP IT Kelas 7-9 & SMA IT Kelas 10-12). */
  includeSma?: boolean;
}

export function buildLegacyPsbStudentDocId(
  applicantId: string,
  targetAcademicYear: string
): string {
  const yearCompact = targetAcademicYear.replace(/\D/g, '').slice(0, 8) || '20262027';
  const safeId = (applicantId || 'app').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  return `psb_${yearCompact}_${safeId}`;
}

export interface LegacyPsbImportYearSummary {
  academicYear: string;
  readyCount: number;
  skippedCount: number;
  smpCount: number;
  smaCount: number;
  gradeCounts: Record<string, number>;
}

export interface LegacyPsbImportPlan {
  items: Array<{
    applicant: Applicant;
    targetAcademicYear: string;
    payload: ActiveStudentFormInput;
  }>;
  byYear: LegacyPsbImportYearSummary[];
  skippedExistingCount: number;
  excludedFutureCount: number;
  excludedSmaCount: number;
  totalCandidateCount: number;
}

export function isLegacyPsbYear(academicYear: string): boolean {
  const start = getAcademicYearStart(academicYear);
  return start !== null && start <= LEGACY_PSB_IMPORT_MAX_START_YEAR;
}

/**
 * Menyusun rencana pemindahan pendaftar PSB berstatus "diterima" dari TA 2026/2027
 * dan TA sebelumnya ke data Santri Aktif di TA yang SAMA (tanpa membawa PSB TA 2027/2028+).
 */
export function buildLegacyPsbToSantriPlan(
  allApplicants: Applicant[],
  allStudents: ActiveStudent[],
  options: LegacyPsbImportOptions = {}
): LegacyPsbImportPlan {
  const includeSma = options.includeSma !== false;
  const smpGradeOverrides = options.smpGradeOverrideByYear || {};
  const smaGradeOverrides = options.smaGradeOverrideByYear || {};

  // Deduplikasi per TA tujuan (karena setiap santri masuk ke TA yang sama dengan TA PSB-nya).
  const nisByYear = new Map<string, Set<string>>();
  const sourceAppIdByYear = new Map<string, Set<string>>();
  const namePhoneByYear = new Map<string, Set<string>>();

  const ensureYearSets = (yr: string) => {
    let nis = nisByYear.get(yr);
    let srcIds = sourceAppIdByYear.get(yr);
    let np = namePhoneByYear.get(yr);
    if (!nis) {
      nis = new Set<string>();
      srcIds = new Set<string>();
      np = new Set<string>();
      for (const s of allStudents) {
        if (s.academicYear !== yr) continue;
        nis.add(s.nis.toUpperCase());
        if (s.sourceApplicantId) srcIds.add(s.sourceApplicantId);
        np.add(`${normalizeKey(s.fullName)}|${normalizePhoneDigits(s.guardianPhone)}`);
      }
      nisByYear.set(yr, nis);
      sourceAppIdByYear.set(yr, srcIds!);
      namePhoneByYear.set(yr, np!);
    }
    return { nis, srcIds: srcIds!, np: np! };
  };

  let excludedFutureCount = 0;
  let excludedSmaCount = 0;
  let skippedExistingCount = 0;
  let totalCandidateCount = 0;

  const yearStats = new Map<string, LegacyPsbImportYearSummary>();
  const ensureYearSummary = (yr: string) => {
    let sum = yearStats.get(yr);
    if (!sum) {
      sum = {
        academicYear: yr,
        readyCount: 0,
        skippedCount: 0,
        smpCount: 0,
        smaCount: 0,
        gradeCounts: {},
      };
      yearStats.set(yr, sum);
    }
    return sum;
  };

  const acceptedSorted = allApplicants
    .filter((a) => a.status === 'diterima')
    .sort((a, b) => {
      const ya = getAcademicYearStart(a.academicYear) ?? 0;
      const yb = getAcademicYearStart(b.academicYear) ?? 0;
      if (ya !== yb) return ya - yb;
      return a.fullName.localeCompare(b.fullName);
    });

  const items: LegacyPsbImportPlan['items'] = [];

  for (const app of acceptedSorted) {
    const startYear = getAcademicYearStart(app.academicYear);
    if (startYear === null) continue;

    // Wajib kecualikan TA 2027/2028 dan selanjutnya.
    if (startYear > LEGACY_PSB_IMPORT_MAX_START_YEAR) {
      excludedFutureCount += 1;
      continue;
    }

    const isSmp = app.track === 'eksternal_smp';
    if (!isSmp && !includeSma) {
      excludedSmaCount += 1;
      continue;
    }

    totalCandidateCount += 1;
    const targetYr = app.academicYear;
    const summary = ensureYearSummary(targetYr);
    const { nis, srcIds, np } = ensureYearSets(targetYr);
    const npKey = `${normalizeKey(app.fullName)}|${normalizePhoneDigits(app.parentPhone)}`;

    if (srcIds.has(app.id) || np.has(npKey)) {
      skippedExistingCount += 1;
      summary.skippedCount += 1;
      continue;
    }

    let overrideGrade: GradeLevel | undefined;
    if (isSmp) {
      const mode = smpGradeOverrides[targetYr] || 'auto';
      if (mode !== 'auto') {
        overrideGrade = mode;
      }
    } else {
      const mode = smaGradeOverrides[targetYr] || 'auto';
      if (mode !== 'auto') {
        overrideGrade = mode;
      }
    }

    const matchedPrev =
      app.track === 'internal_sma'
        ? allStudents.find(
            (s) =>
              s.gradeLevel === 'Kelas 9' &&
              normalizeKey(s.fullName) === normalizeKey(app.fullName)
          )
        : undefined;

    srcIds.add(app.id);
    np.add(npKey);

    const payload = buildStudentPayloadFromPsb(
      app,
      targetYr,
      matchedPrev,
      nis,
      overrideGrade
    );

    items.push({
      applicant: app,
      targetAcademicYear: targetYr,
      payload,
    });

    summary.readyCount += 1;
    if (payload.unitLevel === 'SMP IT') summary.smpCount += 1;
    else summary.smaCount += 1;
    summary.gradeCounts[payload.gradeLevel] =
      (summary.gradeCounts[payload.gradeLevel] || 0) + 1;
  }

  const byYear = Array.from(yearStats.values()).sort((a, b) =>
    a.academicYear.localeCompare(b.academicYear)
  );

  return {
    items,
    byYear,
    skippedExistingCount,
    excludedFutureCount,
    excludedSmaCount,
    totalCandidateCount,
  };
}


