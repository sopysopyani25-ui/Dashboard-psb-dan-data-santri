import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isBootstrappedAdminEmail,
  OperationType,
} from '../firebase';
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
  normalizeApplicantSiblings,
  normalizeInfoSourceOption,
  normalizeInternalDiscountScheme,
  normalizePaymentStatus,
  normalizePromoName,
  normalizeRegistrationFee,
  normalizeReRegistrationDocs,
  PaymentStatus,
  PROMO_ADIK_KANDUNG_MAHROM_ALUMNI_NAME,
  PROMO_KELUARGA_JAUH_BENEFIT,
  PROMO_KELUARGA_JAUH_NAME,
  RegistrationStatus,
  ReRegistrationDocs,
  shouldMigrateApplicantInfoSourceToSibling,
  shouldMigrateKeluargaJauhPromoTo70,
  shouldMigrateLeadInfoSourceToSibling,
  SIBLING_INFO_SOURCE,
} from '../types/psb';
import {
  deriveTargetLevel,
  normalizeLeadFollowUpStatus,
  sanitizeAcademicYear,
  sanitizeApplicantPayload,
  sanitizeLeadPayload,
  sanitizePhone,
  sanitizeRegistrationCode,
  validateApplicantInput,
  validateLeadInput,
} from '../utils/validation';

function sortByUpdatedDesc<T extends { updatedAt: Timestamp | null }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const tA = a.updatedAt ? a.updatedAt.toMillis() : 0;
    const tB = b.updatedAt ? b.updatedAt.toMillis() : 0;
    return tB - tA;
  });
}

export function subscribeApplicants(
  uid: string,
  isAdmin: boolean,
  onData: (items: Applicant[]) => void,
  onError: (err: Error) => void
) {
  const path = 'applicants';
  const q = isAdmin
    ? query(collection(db, path), orderBy('updatedAt', 'desc'), limit(500))
    : query(collection(db, path), where('createdBy', '==', uid), limit(500));

  return onSnapshot(
    q,
    (snapshot) => {
      const rows: Applicant[] = snapshot.docs.map((d) => {
        const data = d.data() as Omit<Applicant, 'id'>;
        const fallbackDate = data.createdAt
          ? data.createdAt.toDate().toISOString().slice(0, 10)
          : '';
        const rawPromo = (data.promoBenefit || '')
          .replace(/[\r\n]+/g, ' ')
          .replace(/\s{2,}/g, ' ')
          .trim();
        const promoBenefit = shouldMigrateKeluargaJauhPromoTo70(
          data.promoName,
          rawPromo
        )
          ? PROMO_KELUARGA_JAUH_BENEFIT
          : isLegacyPromoBenefit(rawPromo)
            ? DEFAULT_PROMO_BENEFIT
            : rawPromo;
        return {
          id: d.id,
          ...data,
          academicYear: data.academicYear || DEFAULT_ACADEMIC_YEAR,
          promoName:
            normalizePromoName(data.promoName) || 'Reguler / Tanpa Promo',
          promoBenefit,
          infoSource: normalizeInfoSourceOption(data.infoSource),
          infoSourceDetail: data.infoSourceDetail || '',
          paymentStatus: normalizePaymentStatus(data.paymentStatus),
          registrationFeeAmount:
            data.track === 'internal_sma'
              ? 0
              : normalizeRegistrationFee(data.registrationFeeAmount),
          annualFeePaidAmount: normalizeAnnualFeeAmount(data.annualFeePaidAmount),
          annualFeePayments: normalizeAnnualFeePayments(data.annualFeePayments),
          internalDiscountScheme: normalizeInternalDiscountScheme(
            data.internalDiscountScheme
          ),
          internalCustomDiscountAmount: normalizeAnnualFeeAmount(
            data.internalCustomDiscountAmount
          ),
          reRegistrationDocs: normalizeReRegistrationDocs(data.reRegistrationDocs),
          hasNoYoungerSibling: data.hasNoYoungerSibling === true,
          youngerSiblings: normalizeApplicantSiblings(data.youngerSiblings),
          registrationDate: data.registrationDate || fallbackDate,
        };
      });
      onData(isAdmin ? rows : sortByUpdatedDesc(rows));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );
}

export function subscribeLeads(
  uid: string,
  isAdmin: boolean,
  onData: (items: Lead[]) => void,
  onError: (err: Error) => void
) {
  const path = 'leads';
  const q = isAdmin
    ? query(collection(db, path), orderBy('updatedAt', 'desc'), limit(500))
    : query(collection(db, path), where('createdBy', '==', uid), limit(500));

  return onSnapshot(
    q,
    (snapshot) => {
      const rows: Lead[] = snapshot.docs.map((d) => {
        const data = d.data() as Omit<Lead, 'id'>;
        return {
          id: d.id,
          ...data,
          academicYear: data.academicYear || DEFAULT_ACADEMIC_YEAR,
          infoSource: normalizeInfoSourceOption(data.infoSource),
          infoSourceDetail: data.infoSourceDetail || '',
          promoInterest: normalizePromoName(data.promoInterest),
          followUpStatus: normalizeLeadFollowUpStatus(data.followUpStatus),
          nextFollowUpDate: data.nextFollowUpDate || '',
        };
      });
      onData(isAdmin ? rows : sortByUpdatedDesc(rows));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );
}

export async function createApplicant(
  rawInput: ApplicantFormInput,
  uid: string,
  email: string
): Promise<string> {
  const validationError = validateApplicantInput(rawInput);
  if (validationError) {
    throw new Error(validationError);
  }
  const clean = sanitizeApplicantPayload(rawInput);
  const newRef = doc(collection(db, 'applicants'));
  const path = `applicants/${newRef.id}`;

  try {
    await setDoc(newRef, {
      ...clean,
      createdBy: uid,
      createdByEmail: email.slice(0, 150),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

const ALLOWED_APPLICANT_KEYS = new Set([
  'academicYear',
  'registrationCode',
  'fullName',
  'gender',
  'track',
  'targetLevel',
  'originClass',
  'domicileCity',
  'domicileProvince',
  'domicileAddress',
  'originSchoolLevel',
  'originSchoolName',
  'promoName',
  'promoBenefit',
  'infoSource',
  'infoSourceDetail',
  'parentName',
  'parentPhone',
  'status',
  'statusCategoryReason',
  'statusReason',
  'selectionSchedule',
  'paymentStatus',
  'registrationFeeAmount',
  'annualFeePaidAmount',
  'annualFeePayments',
  'internalDiscountScheme',
  'internalCustomDiscountAmount',
  'reRegistrationDocs',
  'hasNoYoungerSibling',
  'youngerSiblings',
  'followUpNotes',
  'linkedLeadId',
  'registrationDate',
  'createdBy',
  'createdByEmail',
  'createdAt',
  'updatedAt',
]);

export async function updateApplicant(
  applicantId: string,
  rawInput: ApplicantFormInput
): Promise<void> {
  const validationError = validateApplicantInput(rawInput);
  if (validationError) {
    throw new Error(validationError);
  }
  const clean = sanitizeApplicantPayload(rawInput);
  const path = `applicants/${applicantId}`;
  const docRef = doc(db, 'applicants', applicantId);

  try {
    await updateDoc(docRef, {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message.toLowerCase() : '';
    if (rawMsg.includes('permission') || rawMsg.includes('insufficient')) {
      let existingData: Record<string, unknown> | null = null;
      let repairedKeys: string[] = [];
      try {
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          existingData = snap.data() as Record<string, unknown>;
          const repairPatch = buildLegacyApplicantRepairPatch(existingData, {
            repairReRegistrationDocs: true,
          });
          repairedKeys = Object.keys(repairPatch);
          if (repairedKeys.length > 0) {
            await updateDoc(docRef, {
              ...repairPatch,
              ...clean,
              updatedAt: serverTimestamp(),
            });
            return;
          }
        }
      } catch (retryError) {
        const diagMessage = await buildApplicantPermissionDiagnostic(
          'Edit Data Pendaftar',
          existingData,
          clean as unknown as Record<string, unknown>,
          repairedKeys,
          retryError
        );
        throw new Error(diagMessage);
      }
      const diagMessage = await buildApplicantPermissionDiagnostic(
        'Edit Data Pendaftar',
        existingData,
        clean as unknown as Record<string, unknown>,
        repairedKeys,
        error
      );
      throw new Error(diagMessage);
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

const VALID_ORIGIN_SCHOOL_LEVELS = new Set([
  'SD / MI',
  'SMP IT (Internal)',
  'SMP / MTs (Eksternal)',
  'PKBM / Lainnya',
]);

const VALID_PAYMENT_STATUSES = new Set([
  'belum_bayar',
  'lunas_pendaftaran',
  'cicilan_daftar_ulang',
  'lunas_daftar_ulang',
]);

const VALID_DISCOUNT_SCHEMES = new Set([
  'none',
  'juara_kelas',
  'tasmi_7_juz',
  'anak_karyawan',
]);

function buildLegacyApplicantRepairPatch(
  existingData: Record<string, unknown>,
  options: { repairReRegistrationDocs?: boolean } = {}
): Record<string, unknown> {
  const patch: Record<string, unknown> = {};

  for (const key of Object.keys(existingData)) {
    if (!ALLOWED_APPLICANT_KEYS.has(key)) {
      patch[key] = deleteField();
    }
  }

  const rawYearStr =
    typeof existingData.academicYear === 'string' ? existingData.academicYear : '';
  if (!/^\d{4}\/\d{4}$/.test(rawYearStr)) {
    patch.academicYear = sanitizeAcademicYear(rawYearStr);
  }

  const rawCode =
    typeof existingData.registrationCode === 'string'
      ? existingData.registrationCode
      : '';
  if (
    rawCode.length < 3 ||
    rawCode.length > 32 ||
    !/^[A-Z0-9-]+$/.test(rawCode)
  ) {
    patch.registrationCode = sanitizeRegistrationCode(rawCode);
  }

  const clampOrFill = (
    field: string,
    min: number,
    max: number,
    fallback: string
  ) => {
    const val = existingData[field];
    const str = typeof val === 'string' ? val.trim() : '';
    if (
      typeof val !== 'string' ||
      val.length < min ||
      str.length < min ||
      val.length > max
    ) {
      patch[field] = str.length >= min ? str.slice(0, max) : fallback;
    }
  };

  clampOrFill('fullName', 2, 120, 'Calon Santri');
  clampOrFill('domicileCity', 2, 80, 'Tasikmalaya');
  clampOrFill('domicileProvince', 2, 80, 'Jawa Barat');
  clampOrFill('originSchoolName', 2, 120, 'Sekolah Asal');
  clampOrFill('parentName', 2, 120, 'Wali Santri');

  if (
    typeof existingData.domicileAddress !== 'string' ||
    existingData.domicileAddress.length > 250
  ) {
    patch.domicileAddress =
      typeof existingData.domicileAddress === 'string'
        ? existingData.domicileAddress.trim().slice(0, 250)
        : '';
  }

  if (
    typeof existingData.originClass !== 'string' ||
    existingData.originClass.length > 40
  ) {
    patch.originClass =
      typeof existingData.originClass === 'string'
        ? existingData.originClass.trim().slice(0, 40)
        : '-';
  }

  if (existingData.gender !== 'Putra' && existingData.gender !== 'Putri') {
    patch.gender = 'Putra';
  }

  const validTrack =
    existingData.track === 'internal_sma' ||
    existingData.track === 'eksternal_smp' ||
    existingData.track === 'eksternal_sma'
      ? existingData.track
      : 'eksternal_smp';
  if (existingData.track !== validTrack) {
    patch.track = validTrack;
  }
  const expectedTarget = deriveTargetLevel(validTrack);
  if (existingData.targetLevel !== expectedTarget) {
    patch.targetLevel = expectedTarget;
  }

  if (
    typeof existingData.originSchoolLevel !== 'string' ||
    !VALID_ORIGIN_SCHOOL_LEVELS.has(existingData.originSchoolLevel)
  ) {
    patch.originSchoolLevel =
      validTrack === 'internal_sma'
        ? 'SMP IT (Internal)'
        : validTrack === 'eksternal_smp'
          ? 'SD / MI'
          : 'SMP / MTs (Eksternal)';
  }

  const rawPromoNameOriginal =
    typeof existingData.promoName === 'string' ? existingData.promoName : '';
  const rawPromoName = normalizePromoName(rawPromoNameOriginal);
  if (
    typeof existingData.promoName !== 'string' ||
    rawPromoNameOriginal.length < 2 ||
    rawPromoNameOriginal.length > 100 ||
    rawPromoName.trim().length < 2 ||
    rawPromoName.length > 100
  ) {
    const cleanPromo = (rawPromoName || 'Reguler / Tanpa Promo')
      .trim()
      .slice(0, 100);
    patch.promoName =
      cleanPromo.length >= 2 ? cleanPromo : 'Reguler / Tanpa Promo';
  }

  const rawBenefit =
    typeof existingData.promoBenefit === 'string'
      ? existingData.promoBenefit
      : '';
  const cleanBenefit = rawBenefit
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 150);
  if (typeof existingData.promoBenefit !== 'string' || rawBenefit !== cleanBenefit) {
    patch.promoBenefit = cleanBenefit;
  }

  const rawInfoOriginal =
    typeof existingData.infoSource === 'string' ? existingData.infoSource : '';
  const rawInfo = normalizeInfoSourceOption(rawInfoOriginal);
  if (
    typeof existingData.infoSource !== 'string' ||
    rawInfoOriginal.length < 2 ||
    rawInfoOriginal.length > 80 ||
    rawInfo.trim().length < 2 ||
    rawInfo.length > 80
  ) {
    const cleanInfo = (rawInfo || 'Lainnya').trim().slice(0, 80);
    patch.infoSource = cleanInfo.length >= 2 ? cleanInfo : 'Lainnya';
  }

  if (
    'infoSourceDetail' in existingData &&
    (typeof existingData.infoSourceDetail !== 'string' ||
      existingData.infoSourceDetail.length > 150)
  ) {
    patch.infoSourceDetail =
      typeof existingData.infoSourceDetail === 'string'
        ? existingData.infoSourceDetail.trim().slice(0, 150)
        : '';
  }

  const rawPhone =
    typeof existingData.parentPhone === 'string' ? existingData.parentPhone : '';
  const singleLinePhone = rawPhone.replace(/[\r\n\t]+/g, ' ').trim();
  if (
    rawPhone !== singleLinePhone ||
    singleLinePhone.length < 6 ||
    singleLinePhone.length > 25 ||
    !/^[0-9+\-\s()]+$/.test(singleLinePhone)
  ) {
    const cleanedPhone = sanitizePhone(singleLinePhone);
    patch.parentPhone = cleanedPhone.length >= 6 ? cleanedPhone : '000000';
  }

  const validStatuses = new Set([
    'mendaftar',
    'ragu',
    'tes_seleksi',
    'diterima',
    'mengundurkan_diri',
  ]);
  const currentStatus =
    typeof existingData.status === 'string' &&
    validStatuses.has(existingData.status)
      ? existingData.status
      : 'mendaftar';
  if (existingData.status !== currentStatus) {
    patch.status = currentStatus;
  }

  if (
    typeof existingData.statusCategoryReason !== 'string' ||
    existingData.statusCategoryReason.length > 100
  ) {
    patch.statusCategoryReason =
      typeof existingData.statusCategoryReason === 'string'
        ? existingData.statusCategoryReason.trim().slice(0, 100)
        : '';
  }

  const rawReasonOriginal =
    typeof existingData.statusReason === 'string'
      ? existingData.statusReason
      : '';
  const rawReason = rawReasonOriginal.trim();
  if (
    (currentStatus === 'ragu' || currentStatus === 'mengundurkan_diri') &&
    (rawReasonOriginal.length < 3 ||
      rawReasonOriginal.length > 500 ||
      rawReason.length < 3)
  ) {
    patch.statusReason =
      rawReason.length >= 3
        ? rawReason.slice(0, 500)
        : 'Perlu konfirmasi lebih lanjut';
  } else if (
    typeof existingData.statusReason !== 'string' ||
    existingData.statusReason.length > 500
  ) {
    patch.statusReason =
      typeof existingData.statusReason === 'string'
        ? existingData.statusReason.trim().slice(0, 500)
        : '';
  }

  if (
    typeof existingData.selectionSchedule !== 'string' ||
    existingData.selectionSchedule.length > 80
  ) {
    patch.selectionSchedule =
      typeof existingData.selectionSchedule === 'string'
        ? existingData.selectionSchedule.trim().slice(0, 80)
        : '';
  }

  if (
    'paymentStatus' in existingData &&
    (typeof existingData.paymentStatus !== 'string' ||
      !VALID_PAYMENT_STATUSES.has(existingData.paymentStatus))
  ) {
    patch.paymentStatus = normalizePaymentStatus(existingData.paymentStatus);
  }

  if (
    'registrationFeeAmount' in existingData &&
    (typeof existingData.registrationFeeAmount !== 'number' ||
      !Number.isFinite(existingData.registrationFeeAmount) ||
      existingData.registrationFeeAmount < 0 ||
      existingData.registrationFeeAmount > 100000000)
  ) {
    patch.registrationFeeAmount =
      validTrack === 'internal_sma'
        ? 0
        : normalizeRegistrationFee(existingData.registrationFeeAmount);
  }

  if (
    'annualFeePaidAmount' in existingData &&
    (typeof existingData.annualFeePaidAmount !== 'number' ||
      !Number.isFinite(existingData.annualFeePaidAmount) ||
      existingData.annualFeePaidAmount < 0 ||
      existingData.annualFeePaidAmount > 500000000)
  ) {
    patch.annualFeePaidAmount = 0;
  }

  if (
    'annualFeePayments' in existingData &&
    !Array.isArray(existingData.annualFeePayments)
  ) {
    patch.annualFeePayments = [];
  }

  if (
    'internalDiscountScheme' in existingData &&
    (typeof existingData.internalDiscountScheme !== 'string' ||
      !VALID_DISCOUNT_SCHEMES.has(existingData.internalDiscountScheme))
  ) {
    patch.internalDiscountScheme = 'none';
  }

  if (
    'internalCustomDiscountAmount' in existingData &&
    (typeof existingData.internalCustomDiscountAmount !== 'number' ||
      !Number.isFinite(existingData.internalCustomDiscountAmount) ||
      existingData.internalCustomDiscountAmount < 0 ||
      existingData.internalCustomDiscountAmount > 500000000)
  ) {
    patch.internalCustomDiscountAmount = 0;
  }

  if (options.repairReRegistrationDocs && 'reRegistrationDocs' in existingData) {
    const rawDocs = existingData.reRegistrationDocs;
    const allowedDocKeys = new Set([
      'fc_ktp_ortu',
      'fc_kk',
      'mou',
      'fc_nisn',
      'fc_raport',
      'fc_ijazah',
      'akte',
    ]);
    const isValidDocMap =
      rawDocs &&
      typeof rawDocs === 'object' &&
      !Array.isArray(rawDocs) &&
      ['fc_ktp_ortu', 'fc_kk', 'mou', 'fc_nisn', 'fc_raport', 'fc_ijazah'].every(
        (k) => typeof (rawDocs as Record<string, unknown>)[k] === 'boolean'
      ) &&
      (!('akte' in rawDocs) ||
        typeof (rawDocs as Record<string, unknown>).akte === 'boolean') &&
      Object.keys(rawDocs as Record<string, unknown>).every((k) =>
        allowedDocKeys.has(k)
      );
    if (!isValidDocMap) {
      patch.reRegistrationDocs = normalizeReRegistrationDocs(rawDocs);
    }
  }

  if (
    'hasNoYoungerSibling' in existingData &&
    typeof existingData.hasNoYoungerSibling !== 'boolean'
  ) {
    patch.hasNoYoungerSibling = false;
  }

  if (
    'youngerSiblings' in existingData &&
    !Array.isArray(existingData.youngerSiblings)
  ) {
    patch.youngerSiblings = [];
  }

  if (
    typeof existingData.followUpNotes !== 'string' ||
    existingData.followUpNotes.length > 500
  ) {
    patch.followUpNotes =
      typeof existingData.followUpNotes === 'string'
        ? existingData.followUpNotes.trim().slice(0, 500)
        : '';
  }

  if (
    typeof existingData.linkedLeadId !== 'string' ||
    existingData.linkedLeadId.length > 128
  ) {
    patch.linkedLeadId =
      typeof existingData.linkedLeadId === 'string'
        ? existingData.linkedLeadId.trim().slice(0, 128)
        : '';
  }

  if (
    'registrationDate' in existingData &&
    (typeof existingData.registrationDate !== 'string' ||
      existingData.registrationDate.length > 10 ||
      (existingData.registrationDate !== '' &&
        !/^\d{4}-\d{2}-\d{2}$/.test(existingData.registrationDate)))
  ) {
    patch.registrationDate = '';
  }

  if (
    typeof existingData.createdBy !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(existingData.createdBy)
  ) {
    if (auth.currentUser?.uid) {
      patch.createdBy = auth.currentUser.uid;
    }
  }

  if (
    typeof existingData.createdByEmail !== 'string' ||
    existingData.createdByEmail.length > 150
  ) {
    patch.createdByEmail =
      typeof existingData.createdByEmail === 'string'
        ? existingData.createdByEmail.trim().slice(0, 150)
        : '';
  }

  const tsVal = existingData.createdAt as { toMillis?: unknown } | null | undefined;
  if (!tsVal || typeof tsVal.toMillis !== 'function') {
    patch.createdAt = serverTimestamp();
  }

  return patch;
}

const REQUIRED_APPLICANT_KEYS = [
  'academicYear',
  'registrationCode',
  'fullName',
  'gender',
  'track',
  'targetLevel',
  'originClass',
  'domicileCity',
  'domicileProvince',
  'domicileAddress',
  'originSchoolLevel',
  'originSchoolName',
  'promoName',
  'promoBenefit',
  'infoSource',
  'parentName',
  'parentPhone',
  'status',
  'statusCategoryReason',
  'statusReason',
  'selectionSchedule',
  'followUpNotes',
  'linkedLeadId',
  'createdBy',
  'createdByEmail',
  'createdAt',
  'updatedAt',
] as const;

function collectApplicantRuleIssues(
  existingData: Record<string, unknown>,
  attemptedPatch: Record<string, unknown>
): string[] {
  const merged: Record<string, unknown> = {
    ...existingData,
    ...attemptedPatch,
  };
  const issues: string[] = [];

  const missingKeys = REQUIRED_APPLICANT_KEYS.filter((k) => !(k in merged));
  if (missingKeys.length > 0) {
    issues.push(`kolom wajib hilang (${missingKeys.join(', ')})`);
  }

  const unknownKeys = Object.keys(merged).filter(
    (k) => !ALLOWED_APPLICANT_KEYS.has(k)
  );
  if (unknownKeys.length > 0) {
    issues.push(`kolom tidak dikenal (${unknownKeys.join(', ')})`);
  }

  if (
    typeof merged.academicYear !== 'string' ||
    merged.academicYear.length !== 9 ||
    !/^\d{4}\/\d{4}$/.test(merged.academicYear)
  ) {
    issues.push(`academicYear="${String(merged.academicYear)}"`);
  }

  if (
    typeof merged.registrationCode !== 'string' ||
    merged.registrationCode.length < 3 ||
    merged.registrationCode.length > 32 ||
    !/^[A-Z0-9-]+$/.test(merged.registrationCode)
  ) {
    issues.push(`registrationCode="${String(merged.registrationCode)}"`);
  }

  const checkStrLen = (key: string, min: number, max: number) => {
    const val = merged[key];
    if (typeof val !== 'string' || val.length < min || val.length > max) {
      issues.push(
        `${key} (${typeof val === 'string' ? `panjang ${val.length}` : typeof val})`
      );
    }
  };

  checkStrLen('fullName', 2, 120);
  checkStrLen('originClass', 0, 40);
  checkStrLen('domicileCity', 2, 80);
  checkStrLen('domicileProvince', 2, 80);
  checkStrLen('domicileAddress', 0, 250);
  checkStrLen('originSchoolName', 2, 120);
  checkStrLen('promoName', 2, 100);
  checkStrLen('promoBenefit', 0, 150);
  checkStrLen('infoSource', 2, 80);
  checkStrLen('parentName', 2, 120);
  checkStrLen('statusCategoryReason', 0, 100);
  checkStrLen('statusReason', 0, 500);
  checkStrLen('selectionSchedule', 0, 80);
  checkStrLen('followUpNotes', 0, 500);
  checkStrLen('linkedLeadId', 0, 128);
  checkStrLen('createdByEmail', 0, 150);

  if (merged.gender !== 'Putra' && merged.gender !== 'Putri') {
    issues.push(`gender="${String(merged.gender)}"`);
  }

  const validTrackCombo =
    (merged.track === 'internal_sma' && merged.targetLevel === 'SMA IT') ||
    (merged.track === 'eksternal_smp' && merged.targetLevel === 'SMP IT') ||
    (merged.track === 'eksternal_sma' && merged.targetLevel === 'SMA IT');
  if (!validTrackCombo) {
    issues.push(
      `track/targetLevel="${String(merged.track)}/${String(merged.targetLevel)}"`
    );
  }

  if (
    typeof merged.originSchoolLevel !== 'string' ||
    !VALID_ORIGIN_SCHOOL_LEVELS.has(merged.originSchoolLevel)
  ) {
    issues.push(`originSchoolLevel="${String(merged.originSchoolLevel)}"`);
  }

  if (
    'infoSourceDetail' in merged &&
    (typeof merged.infoSourceDetail !== 'string' ||
      merged.infoSourceDetail.length > 150)
  ) {
    issues.push('infoSourceDetail tidak valid');
  }

  if (
    typeof merged.parentPhone !== 'string' ||
    merged.parentPhone.length < 6 ||
    merged.parentPhone.length > 25 ||
    !/^[0-9+\-\s()]+$/.test(merged.parentPhone)
  ) {
    issues.push(`parentPhone="${String(merged.parentPhone)}"`);
  }

  const validStatusSet = new Set([
    'mendaftar',
    'ragu',
    'tes_seleksi',
    'diterima',
    'mengundurkan_diri',
  ]);
  if (typeof merged.status !== 'string' || !validStatusSet.has(merged.status)) {
    issues.push(`status="${String(merged.status)}"`);
  } else if (
    (merged.status === 'ragu' || merged.status === 'mengundurkan_diri') &&
    (typeof merged.statusReason !== 'string' ||
      merged.statusReason.length < 3 ||
      merged.statusReason.length > 500)
  ) {
    issues.push('statusReason wajib >= 3 karakter');
  }

  if (
    'paymentStatus' in merged &&
    (typeof merged.paymentStatus !== 'string' ||
      !VALID_PAYMENT_STATUSES.has(merged.paymentStatus))
  ) {
    issues.push(`paymentStatus="${String(merged.paymentStatus)}"`);
  }

  if (
    'registrationFeeAmount' in merged &&
    (typeof merged.registrationFeeAmount !== 'number' ||
      !Number.isFinite(merged.registrationFeeAmount) ||
      merged.registrationFeeAmount < 0 ||
      merged.registrationFeeAmount > 100000000)
  ) {
    issues.push(`registrationFeeAmount=${String(merged.registrationFeeAmount)}`);
  }

  if (
    'annualFeePaidAmount' in merged &&
    (typeof merged.annualFeePaidAmount !== 'number' ||
      !Number.isFinite(merged.annualFeePaidAmount) ||
      merged.annualFeePaidAmount < 0 ||
      merged.annualFeePaidAmount > 500000000)
  ) {
    issues.push(`annualFeePaidAmount=${String(merged.annualFeePaidAmount)}`);
  }

  if ('annualFeePayments' in merged) {
    if (!Array.isArray(merged.annualFeePayments)) {
      issues.push('annualFeePayments bukan array');
    } else if (merged.annualFeePayments.length > 50) {
      issues.push('riwayat cicilan TU melebihi 50 entri');
    } else if (merged.annualFeePayments.length > 0) {
      const first = merged.annualFeePayments[0] as Record<string, unknown>;
      const allowedEntryKeys = new Set([
        'id',
        'amount',
        'date',
        'note',
        'recordedBy',
      ]);
      const entryKeys = first && typeof first === 'object' ? Object.keys(first) : [];
      const validFirst =
        first &&
        typeof first === 'object' &&
        entryKeys.every((k) => allowedEntryKeys.has(k)) &&
        typeof first.id === 'string' &&
        first.id.length >= 1 &&
        first.id.length <= 64 &&
        typeof first.amount === 'number' &&
        first.amount >= 0 &&
        first.amount <= 500000000 &&
        typeof first.date === 'string' &&
        first.date.length <= 20 &&
        typeof first.note === 'string' &&
        first.note.length <= 200 &&
        typeof first.recordedBy === 'string' &&
        first.recordedBy.length <= 150;
      if (!validFirst) {
        issues.push(
          `struktur annualFeePayments[0] tidak valid (${entryKeys.join(', ')})`
        );
      }
    }
  }

  if (
    'internalDiscountScheme' in merged &&
    (typeof merged.internalDiscountScheme !== 'string' ||
      !VALID_DISCOUNT_SCHEMES.has(merged.internalDiscountScheme))
  ) {
    issues.push(
      `internalDiscountScheme="${String(merged.internalDiscountScheme)}"`
    );
  }

  if (
    'internalCustomDiscountAmount' in merged &&
    (typeof merged.internalCustomDiscountAmount !== 'number' ||
      !Number.isFinite(merged.internalCustomDiscountAmount) ||
      merged.internalCustomDiscountAmount < 0 ||
      merged.internalCustomDiscountAmount > 500000000)
  ) {
    issues.push('internalCustomDiscountAmount tidak valid');
  }

  if ('reRegistrationDocs' in merged) {
    const rawDocs = merged.reRegistrationDocs;
    const allowedDocKeys = new Set([
      'fc_ktp_ortu',
      'fc_kk',
      'mou',
      'fc_nisn',
      'fc_raport',
      'fc_ijazah',
      'akte',
    ]);
    const validDocs =
      rawDocs &&
      typeof rawDocs === 'object' &&
      !Array.isArray(rawDocs) &&
      ['fc_ktp_ortu', 'fc_kk', 'mou', 'fc_nisn', 'fc_raport', 'fc_ijazah'].every(
        (k) => typeof (rawDocs as Record<string, unknown>)[k] === 'boolean'
      ) &&
      (!('akte' in rawDocs) ||
        typeof (rawDocs as Record<string, unknown>).akte === 'boolean') &&
      Object.keys(rawDocs as Record<string, unknown>).every((k) =>
        allowedDocKeys.has(k)
      );
    if (!validDocs) {
      issues.push('reRegistrationDocs tidak valid');
    }
  }

  if (
    'hasNoYoungerSibling' in merged &&
    typeof merged.hasNoYoungerSibling !== 'boolean'
  ) {
    issues.push('hasNoYoungerSibling harus boolean');
  }

  if ('youngerSiblings' in merged) {
    if (!Array.isArray(merged.youngerSiblings)) {
      issues.push('youngerSiblings bukan array');
    } else if (merged.youngerSiblings.length > 10) {
      issues.push('youngerSiblings melebihi 10 entri');
    } else if (merged.youngerSiblings.length > 0) {
      const firstSib = merged.youngerSiblings[0] as Record<string, unknown>;
      const allowedSibKeys = new Set([
        'id',
        'name',
        'gender',
        'birthYear',
        'notes',
      ]);
      const sibKeys =
        firstSib && typeof firstSib === 'object' ? Object.keys(firstSib) : [];
      const validFirstSib =
        firstSib &&
        typeof firstSib === 'object' &&
        sibKeys.every((k) => allowedSibKeys.has(k)) &&
        typeof firstSib.id === 'string' &&
        firstSib.id.length >= 1 &&
        firstSib.id.length <= 64 &&
        typeof firstSib.name === 'string' &&
        firstSib.name.length >= 2 &&
        firstSib.name.length <= 120 &&
        (firstSib.gender === '' ||
          firstSib.gender === 'L' ||
          firstSib.gender === 'P') &&
        typeof firstSib.birthYear === 'string' &&
        /^\d{4}$/.test(firstSib.birthYear) &&
        typeof firstSib.notes === 'string' &&
        firstSib.notes.length <= 200;
      if (!validFirstSib) {
        issues.push('struktur youngerSiblings[0] tidak valid');
      }
    }
  }

  if (
    'registrationDate' in merged &&
    (typeof merged.registrationDate !== 'string' ||
      merged.registrationDate.length > 10 ||
      (merged.registrationDate !== '' &&
        !/^\d{4}-\d{2}-\d{2}$/.test(merged.registrationDate)))
  ) {
    issues.push(`registrationDate="${String(merged.registrationDate)}"`);
  }

  if (
    typeof merged.createdBy !== 'string' ||
    merged.createdBy.length < 1 ||
    merged.createdBy.length > 128 ||
    !/^[a-zA-Z0-9_-]+$/.test(merged.createdBy)
  ) {
    issues.push(`createdBy="${String(merged.createdBy)}"`);
  }

  const tsVal = merged.createdAt as { toMillis?: unknown } | null | undefined;
  if (
    !('createdAt' in attemptedPatch) &&
    (!tsVal || typeof tsVal.toMillis !== 'function')
  ) {
    issues.push('createdAt bukan timestamp');
  }

  const existingPay = existingData.paymentStatus;
  const nextPay = merged.paymentStatus;
  if (
    'paymentStatus' in attemptedPatch &&
    (existingPay === 'cicilan_daftar_ulang' ||
      existingPay === 'lunas_daftar_ulang') &&
    nextPay !== existingPay
  ) {
    issues.push(
      `status pembayaran terkunci oleh Tim TU (${String(existingPay)})`
    );
  }

  return issues;
}

async function buildApplicantPermissionDiagnostic(
  actionName: string,
  existingData: Record<string, unknown> | null,
  attemptedPatch: Record<string, unknown>,
  repairedKeys: string[],
  rawError: unknown
): Promise<string> {
  const currentUser = auth.currentUser;
  const uid = currentUser?.uid || '';
  const emailLower = (
    currentUser?.email ||
    currentUser?.providerData?.[0]?.email ||
    ''
  )
    .trim()
    .toLowerCase();
  const detailText =
    rawError instanceof Error ? rawError.message : String(rawError || '');

  let isFirestoreAdmin = isBootstrappedAdminEmail(emailLower);
  let hasAdminUidDoc = false;
  let hasAdminEmailDoc = false;
  let hasTeamPinDoc = false;
  let hasTuPinDoc = false;

  if (uid) {
    const [adminUidSnap, adminEmailSnap, teamMemberSnap, tuMemberSnap] =
      await Promise.all([
        getDoc(doc(db, 'admins', uid)).catch(() => null),
        emailLower
          ? getDoc(doc(db, 'adminEmails', emailLower)).catch(() => null)
          : Promise.resolve(null),
        getDoc(doc(db, 'teamMembers', uid)).catch(() => null),
        getDoc(doc(db, 'tuMembers', uid)).catch(() => null),
      ]);
    hasAdminUidDoc = Boolean(adminUidSnap?.exists());
    hasAdminEmailDoc = Boolean(adminEmailSnap?.exists());
    hasTeamPinDoc = Boolean(teamMemberSnap?.exists());
    hasTuPinDoc = Boolean(tuMemberSnap?.exists());
    if (hasAdminUidDoc || hasAdminEmailDoc) {
      isFirestoreAdmin = true;
    }
  }

  const schemaIssues = existingData
    ? collectApplicantRuleIssues(existingData, attemptedPatch)
    : [];

  const changedKeys = existingData
    ? Object.keys(attemptedPatch).filter((k) => {
        if (k === 'updatedAt' || k === 'createdAt') return true;
        return JSON.stringify(existingData[k]) !== JSON.stringify(attemptedPatch[k]);
      })
    : Object.keys(attemptedPatch);

  if (!isFirestoreAdmin && !hasTeamPinDoc) {
    if (hasTuPinDoc) {
      return `Gagal ${actionName}: akun ${emailLower || uid} saat ini hanya terverifikasi sebagai Tim TU (khusus Keuangan Awal Tahun), belum memiliki hak akses Admin / PIN Tim PSB. Minta Admin menambahkan email Anda di Kelola TA & Tim PSB atau masukkan Kode PIN Tim.`;
    }
    return `Gagal ${actionName}: email ${emailLower || '-'} (UID: ${uid || '-'}) belum terdaftar di Daftar Admin Firestore (adminEmails/admins) dan belum terhubung via Kode PIN Tim. Minta Admin utama mendaftarkan email ini di menu Kelola TA & Tim PSB → Tambah Email Admin Baru.`;
  }

  if (!isFirestoreAdmin && hasTeamPinDoc) {
    return `Gagal ${actionName}: akun ${emailLower || uid} menggunakan verifikasi PIN Tim, tetapi PIN Tim di perangkat ini kemungkinan sudah diganti/dinonaktifkan oleh Admin (atau ditolak oleh aturan Firestore). Minta Admin cek Kode PIN Tim terbaru atau daftarkan email Anda langsung di Daftar Email Admin Baru.${schemaIssues.length > 0 ? ` Catatan kolom: ${schemaIssues.join('; ')}.` : ''}`;
  }

  const roleTrace = `admins=${hasAdminUidDoc ? 'ya' : 'tidak'}, adminEmails=${hasAdminEmailDoc ? 'ya' : 'tidak'}, emailVerified=${currentUser?.emailVerified ? 'ya' : 'tidak'}`;
  const changedTrace =
    changedKeys.length > 0 ? `; kolom diubah: ${changedKeys.join(', ')}` : '';
  const repairedNote =
    repairedKeys.length > 0
      ? ` (sudah coba perbaiki: ${repairedKeys.join(', ')})`
      : '';
  const schemaNote =
    schemaIssues.length > 0
      ? ` Masalah data terdeteksi: ${schemaIssues.join('; ')}.`
      : '';

  return `Gagal ${actionName} pada akun Admin (${emailLower || uid})${repairedNote}: ditolak oleh Firestore.${schemaNote} Jika kolom data sudah valid tetapi tetap ditolak, pastikan aturan keamanan firestore.rules terbaru sudah di-Publish di Firebase Console (${roleTrace}${changedTrace}). Detail: ${detailText}`;
}

export async function updateApplicantStatus(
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
): Promise<void> {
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

  const path = `applicants/${applicantId}`;
  const docRef = doc(db, 'applicants', applicantId);
  const updateBody: Record<string, unknown> = {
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
    updatedAt: serverTimestamp(),
  };
  if (payload.paymentStatus !== undefined) {
    updateBody.paymentStatus = normalizePaymentStatus(payload.paymentStatus);
  }
  if (payload.registrationFeeAmount !== undefined) {
    updateBody.registrationFeeAmount = normalizeRegistrationFee(
      payload.registrationFeeAmount
    );
  }
  if (payload.reRegistrationDocs !== undefined) {
    updateBody.reRegistrationDocs = normalizeReRegistrationDocs(
      payload.reRegistrationDocs
    );
  }

  try {
    await updateDoc(docRef, updateBody);
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message.toLowerCase() : '';
    if (rawMsg.includes('permission') || rawMsg.includes('insufficient')) {
      let existingData: Record<string, unknown> | null = null;
      let repairedKeys: string[] = [];
      try {
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          existingData = snap.data() as Record<string, unknown>;
          const repairPatch = buildLegacyApplicantRepairPatch(existingData, {
            repairReRegistrationDocs: payload.reRegistrationDocs === undefined,
          });
          repairedKeys = Object.keys(repairPatch);
          if (repairedKeys.length > 0) {
            await updateDoc(docRef, {
              ...repairPatch,
              ...updateBody,
              updatedAt: serverTimestamp(),
            });
            return;
          }
        }
      } catch (retryError) {
        const diagMessage = await buildApplicantPermissionDiagnostic(
          'Perbarui Status',
          existingData,
          updateBody,
          repairedKeys,
          retryError
        );
        throw new Error(diagMessage);
      }
      const diagMessage = await buildApplicantPermissionDiagnostic(
        'Perbarui Status',
        existingData,
        updateBody,
        repairedKeys,
        error
      );
      throw new Error(diagMessage);
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateApplicantReRegistrationDocs(
  applicantId: string,
  reRegistrationDocs: ReRegistrationDocs
): Promise<void> {
  const path = `applicants/${applicantId}`;
  const docRef = doc(db, 'applicants', applicantId);
  const cleanDocs = normalizeReRegistrationDocs(reRegistrationDocs);
  const attemptBody = {
    reRegistrationDocs: cleanDocs,
    updatedAt: serverTimestamp(),
  };
  try {
    await updateDoc(docRef, attemptBody);
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message.toLowerCase() : '';
    if (rawMsg.includes('permission') || rawMsg.includes('insufficient')) {
      let rawExisting: Record<string, unknown> | null = null;
      let repairedKeys: string[] = [];
      try {
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          rawExisting = snap.data() as Record<string, unknown>;
          const repairPatch = buildLegacyApplicantRepairPatch(rawExisting);
          repairedKeys = Object.keys(repairPatch);
          if (repairedKeys.length > 0) {
            await updateDoc(docRef, {
              ...repairPatch,
              reRegistrationDocs: cleanDocs,
              updatedAt: serverTimestamp(),
            });
            return;
          }
        }
      } catch (retryError) {
        const diagMessage = await buildApplicantPermissionDiagnostic(
          'Ceklis Berkas Daftar Ulang',
          rawExisting,
          attemptBody,
          repairedKeys,
          retryError
        );
        throw new Error(diagMessage);
      }
      const diagMessage = await buildApplicantPermissionDiagnostic(
        'Ceklis Berkas Daftar Ulang',
        rawExisting,
        attemptBody,
        repairedKeys,
        error
      );
      throw new Error(diagMessage);
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateApplicantPaymentStatus(
  applicantId: string,
  paymentStatus: PaymentStatus,
  registrationFeeAmount?: number
): Promise<void> {
  const path = `applicants/${applicantId}`;
  const updateBody: Record<string, unknown> = {
    paymentStatus: normalizePaymentStatus(paymentStatus),
    updatedAt: serverTimestamp(),
  };
  if (registrationFeeAmount !== undefined) {
    updateBody.registrationFeeAmount = normalizeRegistrationFee(
      registrationFeeAmount
    );
  }
  try {
    await updateDoc(doc(db, 'applicants', applicantId), updateBody);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateApplicantAnnualFeePayments(
  applicantId: string,
  payload: {
    annualFeePaidAmount: number;
    annualFeePayments: AnnualFeePaymentEntry[];
    paymentStatus: PaymentStatus;
    internalDiscountScheme?: InternalDiscountScheme;
    internalCustomDiscountAmount?: number;
  }
): Promise<void> {
  const path = `applicants/${applicantId}`;
  const cleanPayments = normalizeAnnualFeePayments(payload.annualFeePayments);
  const cleanTotal = normalizeAnnualFeeAmount(payload.annualFeePaidAmount);
  const updateBody: Record<string, unknown> = {
    annualFeePaidAmount: cleanTotal,
    annualFeePayments: cleanPayments,
    paymentStatus: normalizePaymentStatus(payload.paymentStatus),
    updatedAt: serverTimestamp(),
  };

  if (payload.internalDiscountScheme !== undefined) {
    const scheme = normalizeInternalDiscountScheme(
      payload.internalDiscountScheme
    );
    updateBody.internalDiscountScheme = scheme;
    updateBody.internalCustomDiscountAmount =
      scheme === 'anak_karyawan'
        ? normalizeAnnualFeeAmount(payload.internalCustomDiscountAmount)
        : 0;
  }

  try {
    await updateDoc(doc(db, 'applicants', applicantId), updateBody);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteApplicant(applicantId: string): Promise<void> {
  const path = `applicants/${applicantId}`;
  try {
    await deleteDoc(doc(db, 'applicants', applicantId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createLead(
  rawInput: LeadFormInput,
  uid: string,
  email: string
): Promise<string> {
  const validationError = validateLeadInput(rawInput);
  if (validationError) {
    throw new Error(validationError);
  }
  const clean = sanitizeLeadPayload(rawInput);
  const newRef = doc(collection(db, 'leads'));
  const path = `leads/${newRef.id}`;

  try {
    await setDoc(newRef, {
      ...clean,
      createdBy: uid,
      createdByEmail: email.slice(0, 150),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateLead(
  leadId: string,
  rawInput: LeadFormInput
): Promise<void> {
  const validationError = validateLeadInput(rawInput);
  if (validationError) {
    throw new Error(validationError);
  }
  const clean = sanitizeLeadPayload(rawInput);
  const path = `leads/${leadId}`;

  try {
    await updateDoc(doc(db, 'leads', leadId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markLeadConverted(
  leadId: string,
  applicantId: string
): Promise<void> {
  const path = `leads/${leadId}`;
  try {
    await updateDoc(doc(db, 'leads', leadId), {
      followUpStatus: 'dikonversi',
      nextFollowUpDate: '',
      convertedApplicantId: applicantId.slice(0, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLead(leadId: string): Promise<void> {
  const path = `leads/${leadId}`;
  try {
    await deleteDoc(doc(db, 'leads', leadId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function migrateCloudPsbPromoAndInfoDetail(
  uid: string,
  hasTeamAccess: boolean
): Promise<number> {
  const migrationKey = `psb_cloud_promo60_v2_${uid}`;
  const siblingMigrationKey = `psb_cloud_sibling_source_v2_${uid}`;
  const keluargaJauh70MigrationKey = `psb_cloud_keluarga_jauh_70_v1_${uid}`;
  const cacheKey = 'psb_last_promo_benefit_v1';

  try {
    const rawCache = localStorage.getItem(cacheKey);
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
            if (typeof v === 'string' && !isLegacyPromoBenefit(v)) {
              cleanByPromo[k] = shouldMigrateKeluargaJauhPromoTo70(k, v)
                ? PROMO_KELUARGA_JAUH_BENEFIT
                : v.trim();
            } else if (
              k.trim().toLowerCase() === PROMO_KELUARGA_JAUH_NAME.toLowerCase()
            ) {
              cleanByPromo[k] = PROMO_KELUARGA_JAUH_BENEFIT;
            }
          }
        }
        const cleanHistory = Array.isArray(parsed.history)
          ? parsed.history.filter(
              (v) => typeof v === 'string' && !isLegacyPromoBenefit(v)
            )
          : [];
        localStorage.setItem(
          cacheKey,
          JSON.stringify({
            lastOverall: cleanLast,
            byPromo: cleanByPromo,
            history: cleanHistory,
          })
        );
      } catch {
        // Ignore cache parse error
      }
    }

    const hasRunSweep = localStorage.getItem(migrationKey) === 'true';
    const hasRunSiblingSweep =
      localStorage.getItem(siblingMigrationKey) === 'true';

    const applicantsQuery = hasTeamAccess
      ? query(collection(db, 'applicants'), limit(500))
      : query(collection(db, 'applicants'), where('createdBy', '==', uid), limit(500));

    const leadsQuery = hasTeamAccess
      ? query(collection(db, 'leads'), limit(500))
      : query(collection(db, 'leads'), where('createdBy', '==', uid), limit(500));

    const [applicantsSnap, leadsSnap] = await Promise.all([
      getDocs(applicantsQuery),
      getDocs(leadsQuery),
    ]);

    const pendingUpdates: Array<{
      ref: ReturnType<typeof doc>;
      payload: Record<string, unknown>;
    }> = [];

    for (const d of applicantsSnap.docs) {
      const raw = d.data() as Record<string, unknown>;
      if (!hasTeamAccess && raw.status === 'mengundurkan_diri') {
        continue;
      }
      const rawPromoOriginal =
        typeof raw.promoBenefit === 'string' ? raw.promoBenefit : '';
      const rawPromo = rawPromoOriginal
        .replace(/[\r\n]+/g, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim();
      const hasMultiLinePromo = /[\r\n]/.test(rawPromoOriginal);
      const hasInfoDetailKey =
        Object.prototype.hasOwnProperty.call(raw, 'infoSourceDetail') &&
        typeof raw.infoSourceDetail === 'string';
      const needsKeluargaJauh70Update = shouldMigrateKeluargaJauhPromoTo70(
        raw.promoName,
        rawPromo
      );
      const needsPromoUpdate =
        needsKeluargaJauh70Update ||
        isLegacyPromoBenefit(rawPromo) ||
        hasMultiLinePromo ||
        (!hasRunSweep && !isStandardPromoBenefitPreset(rawPromo));
      const needsSiblingSourceUpdate =
        !hasRunSiblingSweep && shouldMigrateApplicantInfoSourceToSibling(raw);

      if (needsPromoUpdate || !hasInfoDetailKey || needsSiblingSourceUpdate) {
        const payload: Record<string, unknown> = {
          updatedAt: serverTimestamp(),
        };
        if (needsPromoUpdate) {
          payload.promoBenefit = needsKeluargaJauh70Update
            ? PROMO_KELUARGA_JAUH_BENEFIT
            : isLegacyPromoBenefit(rawPromo)
              ? DEFAULT_PROMO_BENEFIT
              : rawPromo.slice(0, 150);
        }
        if (!hasInfoDetailKey) {
          payload.infoSourceDetail = '';
        }
        if (needsSiblingSourceUpdate) {
          payload.infoSource = SIBLING_INFO_SOURCE;
        }
        pendingUpdates.push({ ref: d.ref, payload });
      }
    }

    for (const d of leadsSnap.docs) {
      const raw = d.data() as Record<string, unknown>;
      const hasInfoDetailKey =
        Object.prototype.hasOwnProperty.call(raw, 'infoSourceDetail') &&
        typeof raw.infoSourceDetail === 'string';
      const needsSiblingSourceUpdate =
        !hasRunSiblingSweep && shouldMigrateLeadInfoSourceToSibling(raw);
      if (!hasInfoDetailKey || needsSiblingSourceUpdate) {
        const payload: Record<string, unknown> = {
          updatedAt: serverTimestamp(),
        };
        if (!hasInfoDetailKey) {
          payload.infoSourceDetail = '';
        }
        if (needsSiblingSourceUpdate) {
          payload.infoSource = SIBLING_INFO_SOURCE;
        }
        pendingUpdates.push({
          ref: d.ref,
          payload,
        });
      }
    }

    const CHUNK_SIZE = 400;
    for (let i = 0; i < pendingUpdates.length; i += CHUNK_SIZE) {
      const chunk = pendingUpdates.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        batch.update(op.ref, op.payload);
      }
      await batch.commit();
    }

    localStorage.setItem(migrationKey, 'true');
    localStorage.setItem(siblingMigrationKey, 'true');
    localStorage.setItem(keluargaJauh70MigrationKey, 'true');
    return pendingUpdates.length;
  } catch {
    return 0;
  }
}

export async function checkWorkspaceSeeded(uid: string): Promise<boolean> {
  const path = `workspaceMeta/seed_${uid}`;
  try {
    const snap = await getDoc(doc(db, 'workspaceMeta', `seed_${uid}`));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function seedSamplePsbData(
  uid: string,
  email: string,
  academicYear = DEFAULT_ACADEMIC_YEAR
): Promise<boolean> {
  const targetYear = sanitizeAcademicYear(academicYear);
  const sentinelRef = doc(db, 'workspaceMeta', `seed_${uid}`);
  try {
    const existing = await getDoc(sentinelRef);
    if (existing.exists()) {
      return false;
    }

    const batch = writeBatch(db);

    const sampleApplicants: ApplicantFormInput[] = [
      {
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
        promoName: PROMO_ADIK_KANDUNG_MAHROM_ALUMNI_NAME,
        promoBenefit: DEFAULT_PROMO_BENEFIT,
        infoSource: 'Santri Internal Kelas IX',
        infoSourceDetail: '',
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
      },
      {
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
        infoSourceDetail: '',
        parentName: 'Hj. Siti Rahmawati',
        parentPhone: '0813-4455-7788',
        status: 'ragu',
        statusCategoryReason: 'Menunggu Diskusi Keluarga Besar',
        statusReason: 'Orang tua masih mendiskusikan pilihan peminatan saintek di SMA IT atau program khusus tahfidz.',
        selectionSchedule: '',
        paymentStatus: 'belum_bayar',
        registrationFeeAmount: 0,
        followUpNotes: 'Dijadwalkan konsultasi kurikulum SMA IT dengan Wakil Kurikulum pekan ini.',
        linkedLeadId: '',
        registrationDate: '2026-10-08',
      },
      {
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
        infoSourceDetail: '',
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
      },
      {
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
        infoSourceDetail: 'Instagram @ummulqurotasikmalaya',
        parentName: 'Rizky Ramadhan',
        parentPhone: '0856-7711-2200',
        status: 'mendaftar',
        statusCategoryReason: '',
        statusReason: '',
        selectionSchedule: 'Menunggu Verifikasi Berkas',
        paymentStatus: 'lunas_pendaftaran',
        registrationFeeAmount: 150000,
        followUpNotes: 'Baru melunasi biaya formulir pendaftaran awal tahun, perlu kirim panduan tes masuk.',
        linkedLeadId: '',
        registrationDate: '2026-09-24',
      },
      {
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
        infoSourceDetail: 'Google Pencarian PSB',
        parentName: 'Dr. Hendra Wijaya',
        parentPhone: '0817-9900-3344',
        status: 'mengundurkan_diri',
        statusCategoryReason: 'Diterima di Sekolah Negeri / Unggulan Lain',
        statusReason: 'Calon santri diterima jalur prestasi di SMAN unggulan dekat rumah orang tua di Bekasi.',
        selectionSchedule: '',
        paymentStatus: 'belum_bayar',
        registrationFeeAmount: DEFAULT_REGISTRATION_FEE,
        followUpNotes: 'Wali santri sudah mengonfirmasi pengunduran diri dengan baik melalui telepon.',
        linkedLeadId: '',
        registrationDate: '2026-11-05',
      },
      {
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
        infoSourceDetail: 'Kakak kelas 10 SMA IT',
        parentName: 'Ibu Ratna Dewi',
        parentPhone: '0812-3400-5678',
        status: 'tes_seleksi',
        statusCategoryReason: '',
        statusReason: '',
        selectionSchedule: 'Minggu, 20 Des 2026 · 09.00 WIB',
        paymentStatus: 'lunas_pendaftaran',
        registrationFeeAmount: 0,
        followUpNotes: 'Adik dari santri kelas 10 SMA IT; orang tua meminta jadwal tes offline.',
        linkedLeadId: '',
        registrationDate: '2026-12-03',
      },
    ];

    for (const item of sampleApplicants) {
      const ref = doc(collection(db, 'applicants'));
      batch.set(ref, {
        ...item,
        createdBy: uid,
        createdByEmail: email.slice(0, 150),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const sampleLeads: LeadFormInput[] = [
      {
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
        infoSourceDetail: 'Instagram Reels',
        promoInterest: '',
        existingSantriRef: '',
        inquirySummary: 'Menanyakan rincian uang pangkal, SPP bulanan asrama, dan kuota kamar putra SMP IT.',
        followUpStatus: 'sudah_diinfo',
        nextFollowUpDate: new Date().toISOString().slice(0, 10),
        convertedApplicantId: '',
      },
      {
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
        infoSourceDetail: 'Roadshow MTsN 1 Cirebon',
        promoInterest: '',
        existingSantriRef: '',
        inquirySummary: 'Pernah bertanya saat kunjungan sekolah tahun lalu, kini menghubungi kembali untuk menanyakan syarat pendaftaran SMA.',
        followUpStatus: 'berminat',
        nextFollowUpDate: '2026-12-20',
        convertedApplicantId: '',
      },
      {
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
        infoSourceDetail: 'Wali dari M. Farhan Al-Faruq',
        promoInterest: '',
        existingSantriRef: 'Wali dari M. Farhan Al-Faruq (Kelas 9A Putra)',
        inquirySummary: 'Wali santri existing mendaftarkan adik perempuannya masuk SMP IT dan meminta info jadwal kunjungan.',
        followUpStatus: 'sudah_diinfo',
        nextFollowUpDate: '',
        convertedApplicantId: '',
      },
    ];

    for (const lead of sampleLeads) {
      const ref = doc(collection(db, 'leads'));
      batch.set(ref, {
        ...lead,
        createdBy: uid,
        createdByEmail: email.slice(0, 150),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(sentinelRef, {
      seeded: true,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'applicants|leads|workspaceMeta');
  }
}
