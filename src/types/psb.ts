import { Timestamp } from 'firebase/firestore';

export type Gender = 'Putra' | 'Putri';

export type RegistrationTrack = 'internal_sma' | 'eksternal_smp' | 'eksternal_sma';

export type TargetLevel = 'SMP IT' | 'SMA IT';

export type OriginSchoolLevel =
  | 'SD / MI'
  | 'SMP IT (Internal)'
  | 'SMP / MTs (Eksternal)'
  | 'SMA / MA (Eksternal)'
  | 'PKBM / Lainnya';

export type EnrollmentType = 'reguler' | 'pindahan';

export type TargetGrade =
  | 'Kelas 7'
  | 'Kelas 8'
  | 'Kelas 9'
  | 'Kelas 10'
  | 'Kelas 11'
  | 'Kelas 12';

export type RegistrationStatus =
  | 'mendaftar'
  | 'ragu'
  | 'tes_seleksi'
  | 'diterima'
  | 'mengundurkan_diri';

export type PaymentStatus =
  | 'belum_bayar'
  | 'lunas_pendaftaran'
  | 'cicilan_daftar_ulang'
  | 'lunas_daftar_ulang';

export type LeadCategory =
  | 'kontak_baru'
  | 'kontak_lama_bertanya'
  | 'wali_santri_mendaftar_kembali';

export type LeadFollowUpStatus =
  | 'sudah_diinfo'
  | 'berminat'
  | 'dikonversi'
  | 'tidak_lanjut';

export type InternalDiscountScheme =
  | 'none'
  | 'juara_kelas'
  | 'tasmi_7_juz'
  | 'anak_karyawan';

export interface AnnualFeePaymentEntry {
  id: string;
  amount: number;
  date: string;
  note: string;
  recordedBy: string;
}

export type ReRegistrationDocKey =
  | 'fc_ktp_ortu'
  | 'fc_kk'
  | 'mou'
  | 'fc_nisn'
  | 'fc_raport'
  | 'fc_ijazah'
  | 'akte';

export interface ReRegistrationDocs {
  fc_ktp_ortu: boolean;
  fc_kk: boolean;
  mou: boolean;
  fc_nisn: boolean;
  fc_raport: boolean;
  fc_ijazah: boolean;
  akte: boolean;
}

export interface YoungerSiblingEntry {
  id: string;
  name: string;
  gender: 'L' | 'P' | '';
  birthYear: string;
  actualGrade?: string;
  notes: string;
}

export interface Applicant {
  id: string;
  academicYear: string;
  registrationCode: string;
  fullName: string;
  gender: Gender;
  track: RegistrationTrack;
  targetLevel: TargetLevel;
  enrollmentType?: EnrollmentType;
  targetGrade?: TargetGrade;
  originClass: string;
  domicileCity: string;
  domicileProvince: string;
  domicileAddress: string;
  originSchoolLevel: OriginSchoolLevel;
  originSchoolName: string;
  promoName: string;
  promoBenefit: string;
  infoSource: string;
  infoSourceDetail?: string;
  parentName: string;
  parentPhone: string;
  status: RegistrationStatus;
  statusCategoryReason: string;
  statusReason: string;
  selectionSchedule: string;
  paymentStatus: PaymentStatus;
  registrationFeeAmount: number;
  annualFeePaidAmount?: number;
  annualFeePayments?: AnnualFeePaymentEntry[];
  internalDiscountScheme?: InternalDiscountScheme;
  internalCustomDiscountAmount?: number;
  reRegistrationDocs?: ReRegistrationDocs;
  hasNoYoungerSibling?: boolean;
  youngerSiblings?: YoungerSiblingEntry[];
  followUpNotes: string;
  linkedLeadId: string;
  skipAutoLeadSync?: boolean;
  registrationDate?: string;
  createdBy: string;
  createdByEmail: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ApplicantFormInput {
  academicYear: string;
  registrationCode: string;
  fullName: string;
  gender: Gender;
  track: RegistrationTrack;
  targetLevel: TargetLevel;
  enrollmentType?: EnrollmentType;
  targetGrade?: TargetGrade;
  originClass: string;
  domicileCity: string;
  domicileProvince: string;
  domicileAddress: string;
  originSchoolLevel: OriginSchoolLevel;
  originSchoolName: string;
  promoName: string;
  promoBenefit: string;
  infoSource: string;
  infoSourceDetail: string;
  parentName: string;
  parentPhone: string;
  status: RegistrationStatus;
  statusCategoryReason: string;
  statusReason: string;
  selectionSchedule: string;
  paymentStatus: PaymentStatus;
  registrationFeeAmount: number;
  hasNoYoungerSibling?: boolean;
  youngerSiblings?: YoungerSiblingEntry[];
  followUpNotes: string;
  linkedLeadId: string;
  skipAutoLeadSync?: boolean;
  registrationDate: string;
}

export interface Lead {
  id: string;
  academicYear: string;
  contactName: string;
  phone: string;
  leadCategory: LeadCategory;
  childName: string;
  childGender: Gender;
  targetLevel: TargetLevel;
  track: RegistrationTrack;
  domicileCity: string;
  originSchoolName: string;
  infoSource: string;
  infoSourceDetail?: string;
  promoInterest: string;
  existingSantriRef: string;
  inquirySummary: string;
  followUpStatus: LeadFollowUpStatus;
  nextFollowUpDate: string;
  convertedApplicantId: string;
  isAutoFromRegistration?: boolean;
  leadInputDate?: string;
  createdBy: string;
  createdByEmail: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface LeadFormInput {
  academicYear: string;
  contactName: string;
  phone: string;
  leadCategory: LeadCategory;
  childName: string;
  childGender: Gender;
  targetLevel: TargetLevel;
  track: RegistrationTrack;
  domicileCity: string;
  originSchoolName: string;
  infoSource: string;
  infoSourceDetail: string;
  promoInterest: string;
  existingSantriRef: string;
  inquirySummary: string;
  followUpStatus: LeadFollowUpStatus;
  nextFollowUpDate: string;
  convertedApplicantId: string;
  isAutoFromRegistration?: boolean;
  leadInputDate?: string;
}

export const DEFAULT_ACADEMIC_YEAR = '2026/2027';

export const PRESET_ACADEMIC_YEARS = [
  '2024/2025',
  '2025/2026',
  '2026/2027',
  '2027/2028',
  '2028/2029',
];

export type ActiveView =
  | 'overview'
  | 'internal'
  | 'external'
  | 'pipeline'
  | 'leads'
  | 'tu_finance'
  | 'analytics';

export const TRACK_LABELS: Record<RegistrationTrack, string> = {
  internal_sma: 'Internal SMP IT → SMA IT (Kelas 9)',
  eksternal_smp: 'Eksternal → SMP IT',
  eksternal_sma: 'Eksternal → SMA IT',
};

export const ENROLLMENT_TYPE_LABELS: Record<EnrollmentType, string> = {
  reguler: 'Reguler (Kelas Awal)',
  pindahan: 'Pindahan (Mutasi)',
};

export const DEFAULT_ENTRY_GRADE: Record<TargetLevel, TargetGrade> = {
  'SMP IT': 'Kelas 7',
  'SMA IT': 'Kelas 10',
};

export const TRANSFER_GRADE_OPTIONS: Record<TargetLevel, TargetGrade[]> = {
  'SMP IT': ['Kelas 8', 'Kelas 9'],
  'SMA IT': ['Kelas 11', 'Kelas 12'],
};

export function normalizeEnrollmentType(
  value: unknown,
  track?: RegistrationTrack
): EnrollmentType {
  if (track === 'internal_sma') return 'reguler';
  return value === 'pindahan' ? 'pindahan' : 'reguler';
}

export function normalizeTargetGrade(
  value: unknown,
  track: RegistrationTrack,
  enrollmentType: EnrollmentType
): TargetGrade {
  const level: TargetLevel = track === 'eksternal_smp' ? 'SMP IT' : 'SMA IT';
  if (enrollmentType === 'pindahan' && track !== 'internal_sma') {
    const allowed = TRANSFER_GRADE_OPTIONS[level];
    if (allowed.includes(value as TargetGrade)) {
      return value as TargetGrade;
    }
    return allowed[0];
  }
  return DEFAULT_ENTRY_GRADE[level];
}

export function isTransferApplicant(
  applicant: Pick<Applicant, 'track' | 'enrollmentType'>
): boolean {
  return (
    applicant.track !== 'internal_sma' && applicant.enrollmentType === 'pindahan'
  );
}

export function getTransferBadgeLabel(
  applicant: Pick<Applicant, 'track' | 'enrollmentType' | 'targetGrade'>
): string | null {
  if (!isTransferApplicant(applicant)) return null;
  const grade = normalizeTargetGrade(
    applicant.targetGrade,
    applicant.track,
    'pindahan'
  );
  return `Pindahan - ${grade}`;
}

export const STATUS_LABELS: Record<RegistrationStatus, string> = {
  mendaftar: 'Mendaftar',
  ragu: 'Ragu-ragu',
  tes_seleksi: 'Tes Seleksi',
  diterima: 'Diterima',
  mengundurkan_diri: 'Mengundurkan Diri',
};

export const RAGU_INTERNAL_DESC =
  'Belum mendaftar lanjut SMA IT UQ, namun belum memutuskan mengundurkan diri.';
export const RAGU_EXTERNAL_DESC =
  'Baru sampai tahap mendaftar saja (belum dipastikan diterima/daftar ulang).';

export function getRaguDescriptionForTrack(track?: RegistrationTrack): string {
  if (track === 'internal_sma') return RAGU_INTERNAL_DESC;
  if (track === 'eksternal_smp' || track === 'eksternal_sma') {
    return RAGU_EXTERNAL_DESC;
  }
  return `Internal: ${RAGU_INTERNAL_DESC} · Eksternal: ${RAGU_EXTERNAL_DESC}`;
}

export const DEFAULT_PAYMENT_STATUS: PaymentStatus = 'belum_bayar';
export const DEFAULT_REGISTRATION_FEE = 300000;
export const DEFAULT_UANG_BANGUNAN_BASE = 6000000;
export const INTERNAL_FIXED_DISCOUNT_AMOUNT = 1000000;

export const INTERNAL_DISCOUNT_SCHEME_OPTIONS: Array<{
  id: InternalDiscountScheme;
  label: string;
  description: string;
}> = [
  {
    id: 'none',
    label: 'Tanpa Potongan',
    description: 'Potongan Rp 0 · membayar penuh sesuai Tarif Dasar Internal',
  },
  {
    id: 'juara_kelas',
    label: 'Juara 1, 2, atau 3 di Kelas',
    description: 'Otomatis potong Rp 1.000.000 (hanya satu jenis potongan)',
  },
  {
    id: 'tasmi_7_juz',
    label: "Tasmi' 7 Juz Sekali Duduk",
    description: 'Otomatis potong Rp 1.000.000 (hanya satu jenis potongan)',
  },
  {
    id: 'anak_karyawan',
    label: 'Anak Karyawan',
    description: 'Isi manual Nominal Potongan Khusus (Rp) · tanpa potongan Rp 1 jt / promo %',
  },
];

export const INTERNAL_DISCOUNT_SCHEME_LABELS: Record<
  InternalDiscountScheme,
  string
> = {
  none: 'Tanpa Potongan',
  juara_kelas: 'Juara 1, 2, atau 3 di Kelas',
  tasmi_7_juz: "Tasmi' 7 Juz Sekali Duduk",
  anak_karyawan: 'Anak Karyawan',
};

export function normalizeInternalDiscountScheme(
  value: unknown
): InternalDiscountScheme {
  if (
    value === 'juara_kelas' ||
    value === 'tasmi_7_juz' ||
    value === 'anak_karyawan'
  ) {
    return value;
  }
  return 'none';
}

export const REREGISTRATION_DOC_ITEMS: Array<{
  key: ReRegistrationDocKey;
  label: string;
  shortLabel: string;
}> = [
  {
    key: 'fc_ktp_ortu',
    label: 'FC KTP Kedua Orangtua',
    shortLabel: 'FC KTP Ortu',
  },
  {
    key: 'fc_kk',
    label: 'FC Kartu Keluarga',
    shortLabel: 'FC KK',
  },
  {
    key: 'mou',
    label: 'MOU',
    shortLabel: 'MOU',
  },
  {
    key: 'fc_nisn',
    label: 'FC Kartu NISN',
    shortLabel: 'FC NISN',
  },
  {
    key: 'fc_raport',
    label: 'FC Raport 3 Semester Terakhir',
    shortLabel: 'FC Raport 3 Smt',
  },
  {
    key: 'fc_ijazah',
    label: 'FC Ijazah SD/SMP',
    shortLabel: 'FC Ijazah',
  },
  {
    key: 'akte',
    label: 'FC Akte Kelahiran',
    shortLabel: 'Akte',
  },
];

export const INTERNAL_REREGISTRATION_DOC_ITEMS =
  REREGISTRATION_DOC_ITEMS.filter(
    (item) =>
      item.key === 'fc_ktp_ortu' || item.key === 'fc_kk' || item.key === 'mou'
  );

export function getReRegistrationDocItemsForTrack(
  track?: RegistrationTrack
) {
  return track === 'internal_sma'
    ? INTERNAL_REREGISTRATION_DOC_ITEMS
    : REREGISTRATION_DOC_ITEMS;
}

export const DEFAULT_REREGISTRATION_DOCS: ReRegistrationDocs = {
  fc_ktp_ortu: false,
  fc_kk: false,
  mou: false,
  fc_nisn: false,
  fc_raport: false,
  fc_ijazah: false,
  akte: false,
};

export function normalizeReRegistrationDocs(value: unknown): ReRegistrationDocs {
  if (!value || typeof value !== 'object') {
    return { ...DEFAULT_REREGISTRATION_DOCS };
  }
  const obj = value as Record<string, unknown>;
  return {
    fc_ktp_ortu: obj.fc_ktp_ortu === true,
    fc_kk: obj.fc_kk === true,
    mou: obj.mou === true,
    fc_nisn: obj.fc_nisn === true,
    fc_raport: obj.fc_raport === true,
    fc_ijazah: obj.fc_ijazah === true,
    akte: obj.akte === true,
  };
}

export interface ReRegistrationDocsProgress {
  docs: ReRegistrationDocs;
  checkedCount: number;
  totalCount: number;
  progressPct: number;
  isComplete: boolean;
  missingLabels: string[];
}

export function computeReRegistrationDocsProgress(
  value?: unknown,
  track?: RegistrationTrack
): ReRegistrationDocsProgress {
  const docs = normalizeReRegistrationDocs(value);
  const items = getReRegistrationDocItemsForTrack(track);
  const totalCount = items.length;
  const missingLabels: string[] = [];
  let checkedCount = 0;

  for (const item of items) {
    if (docs[item.key]) {
      checkedCount += 1;
    } else {
      missingLabels.push(item.label);
    }
  }

  const progressPct =
    totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;

  return {
    docs,
    checkedCount,
    totalCount,
    progressPct,
    isComplete: checkedCount === totalCount,
    missingLabels,
  };
}

export function normalizeYoungerSiblings(
  value: unknown
): YoungerSiblingEntry[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object'
    )
    .slice(0, 10)
    .map((item, idx) => {
      const rawGender = item.gender;
      const gender: YoungerSiblingEntry['gender'] =
        rawGender === 'L' || rawGender === 'Putra'
          ? 'L'
          : rawGender === 'P' || rawGender === 'Putri'
            ? 'P'
            : '';
      const birthYear =
        typeof item.birthYear === 'string' || typeof item.birthYear === 'number'
          ? String(item.birthYear).replace(/\D/g, '').slice(0, 4)
          : '';
      return {
        id:
          typeof item.id === 'string' && item.id.trim()
            ? item.id.trim().slice(0, 64)
            : `sib_${idx + 1}`,
        name:
          typeof item.name === 'string' ? item.name.trim().slice(0, 120) : '',
        gender,
        birthYear,
        actualGrade:
          typeof item.actualGrade === 'string'
            ? item.actualGrade.trim().slice(0, 50)
            : '',
        notes:
          typeof item.notes === 'string'
            ? item.notes.trim().slice(0, 200)
            : '',
      };
    });
}

export interface DynamicAcademicYearInfo {
  activeStartYear: number;
  psbStartYear: number;
  activeAcademicYear: string;
  psbAcademicYear: string;
}

export function getCurrentActiveAcademicYearInfo(
  referenceDate = new Date()
): DynamicAcademicYearInfo {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth(); // 0-indexed: 6 = Juli, 11 = Desember
  const activeStartYear = month >= 6 ? year : year - 1;
  const psbStartYear = activeStartYear + 1;
  return {
    activeStartYear,
    psbStartYear,
    activeAcademicYear: `${activeStartYear}/${activeStartYear + 1}`,
    psbAcademicYear: `${psbStartYear}/${psbStartYear + 1}`,
  };
}

export const SIBLING_GRADE_OPTIONS = [
  'TK A',
  'TK B',
  'Kelas 1 SD',
  'Kelas 2 SD',
  'Kelas 3 SD',
  'Kelas 4 SD',
  'Kelas 5 SD',
  'Kelas 6 SD',
  'Kelas 7 SMP',
  'Kelas 8 SMP',
  'Kelas 9 SMP',
] as const;

export type SiblingGradeOption = (typeof SIBLING_GRADE_OPTIONS)[number];

export function normalizeSiblingGradeValue(
  value: string | undefined | null
): string {
  const cleaned = (value || '').trim();
  if (!cleaned) return '';
  if (cleaned.toLowerCase() === 'tk') return 'TK B';
  return cleaned;
}

export interface SiblingGradeCalculationResult {
  actualGrade: string;
  gradeLabel: string;
  activeAcademicYear: string;
  smpTargetTa: string | null;
  smaTargetTa: string | null;
  defaultTargetYear: string | null;
  defaultTargetLevel: TargetLevel | null;
  smpBadgeLabel: string | null;
  smaBadgeLabel: string | null;
  isVerifiedGrade: boolean;
}

export function estimateSiblingPsbYearsFromGrade(
  actualGradeInput: string | undefined | null,
  baseAcademicYear?: string
): SiblingGradeCalculationResult | null {
  const cleaned = (actualGradeInput || '').trim();
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();

  const resolvedActiveInfo = getCurrentActiveAcademicYearInfo();
  const effectiveBaseYear = baseAcademicYear || resolvedActiveInfo.activeAcademicYear;
  const baseYearMatch = effectiveBaseYear.match(/^(\d{4})\/\d{4}$/);
  const baseStart = baseYearMatch
    ? Number(baseYearMatch[1])
    : resolvedActiveInfo.activeStartYear;
  const activeAcademicYear = `${baseStart}/${baseStart + 1}`;

  // 1. SD Grades (1 - 6)
  // Usia 6 = Kelas 1 SD ... Usia 11 = Kelas 6 SD
  // Kelas 6 SD di TA Aktif 2026/2027 -> Siap PSB SMP TA 2027/2028, SMA TA 2030/2031
  const sdMatch =
    lower.match(/(?:kelas|kls)\s*([1-6])(?:\s*sd|\s*mi)?/i) ||
    lower.match(/\b([1-6])\s*(?:sd|mi)\b/i);
  if (sdMatch) {
    const gradeNum = Number(sdMatch[1]);
    if (gradeNum >= 1 && gradeNum <= 6) {
      const smpStart = baseStart + (7 - gradeNum);
      const smaStart = smpStart + 3;
      const smpTargetTa = `${smpStart}/${smpStart + 1}`;
      const smaTargetTa = `${smaStart}/${smaStart + 1}`;
      return {
        actualGrade: `Kelas ${gradeNum} SD`,
        gradeLabel: `Kelas ${gradeNum} SD`,
        activeAcademicYear,
        smpTargetTa,
        smaTargetTa,
        defaultTargetYear: smpTargetTa,
        defaultTargetLevel: 'SMP IT',
        smpBadgeLabel: `Siap PSB SMP: TA ${smpTargetTa}`,
        smaBadgeLabel: `Siap PSB SMA: TA ${smaTargetTa}`,
        isVerifiedGrade: true,
      };
    }
  }

  // 2. SMP Grades (7 - 9)
  // Usia 12 = Kelas 7 SMP ... Usia 14 = Kelas 9 SMP
  const smpMatch =
    lower.match(/(?:kelas|kls)\s*([7-9])(?:\s*smp|\s*mts)?/i) ||
    lower.match(/\b([7-9])\s*(?:smp|mts)\b/i);
  if (smpMatch) {
    const gradeNum = Number(smpMatch[1]);
    if (gradeNum >= 7 && gradeNum <= 9) {
      const smaStart = baseStart + (10 - gradeNum);
      const smaTargetTa = `${smaStart}/${smaStart + 1}`;
      return {
        actualGrade: `Kelas ${gradeNum} SMP`,
        gradeLabel: `Kelas ${gradeNum} SMP`,
        activeAcademicYear,
        smpTargetTa: null,
        smaTargetTa,
        defaultTargetYear: smaTargetTa,
        defaultTargetLevel: 'SMA IT',
        smpBadgeLabel: null,
        smaBadgeLabel: `Siap PSB SMA: TA ${smaTargetTa}`,
        isVerifiedGrade: true,
      };
    }
  }

  // 3. SMA Grades (10 - 12) & Lulus / Alumni
  const smaMatch =
    lower.match(/(?:kelas|kls)\s*(1[0-2])(?:\s*sma|\s*ma|\s*smk)?/i) ||
    lower.match(/\b(1[0-2])\s*(?:sma|ma|smk)\b/i);
  if (smaMatch) {
    const gradeNum = Number(smaMatch[1]);
    return {
      actualGrade: `Kelas ${gradeNum} SMA`,
      gradeLabel: `Kelas ${gradeNum} SMA`,
      activeAcademicYear,
      smpTargetTa: null,
      smaTargetTa: null,
      defaultTargetYear: null,
      defaultTargetLevel: null,
      smpBadgeLabel: null,
      smaBadgeLabel: null,
      isVerifiedGrade: true,
    };
  }

  if (lower.includes('lulus') || lower.includes('alumni')) {
    return {
      actualGrade: 'Lulus / Alumni',
      gradeLabel: 'Lulus / Alumni',
      activeAcademicYear,
      smpTargetTa: null,
      smaTargetTa: null,
      defaultTargetYear: null,
      defaultTargetLevel: null,
      smpBadgeLabel: null,
      smaBadgeLabel: null,
      isVerifiedGrade: true,
    };
  }

  // 4. TK A (harus dicek sebelum TK/TK B generik)
  if (lower.includes('tk a') || lower.includes('tk-a') || lower === 'tka') {
    const smpStart = baseStart + 8;
    const smaStart = smpStart + 3;
    const smpTargetTa = `${smpStart}/${smpStart + 1}`;
    const smaTargetTa = `${smaStart}/${smaStart + 1}`;
    return {
      actualGrade: 'TK A',
      gradeLabel: 'TK A',
      activeAcademicYear,
      smpTargetTa,
      smaTargetTa,
      defaultTargetYear: smpTargetTa,
      defaultTargetLevel: 'SMP IT',
      smpBadgeLabel: `Siap PSB SMP: TA ${smpTargetTa}`,
      smaBadgeLabel: `Siap PSB SMA: TA ${smaTargetTa}`,
      isVerifiedGrade: true,
    };
  }

  // 5. TK B (atau legacy 'TK')
  if (
    lower.includes('tk b') ||
    lower.includes('tk-b') ||
    lower === 'tkb' ||
    lower === 'tk' ||
    lower.match(/\btk\b/) ||
    lower.includes('taman kanak')
  ) {
    const smpStart = baseStart + 7;
    const smaStart = smpStart + 3;
    const smpTargetTa = `${smpStart}/${smpStart + 1}`;
    const smaTargetTa = `${smaStart}/${smaStart + 1}`;
    return {
      actualGrade: 'TK B',
      gradeLabel: 'TK B',
      activeAcademicYear,
      smpTargetTa,
      smaTargetTa,
      defaultTargetYear: smpTargetTa,
      defaultTargetLevel: 'SMP IT',
      smpBadgeLabel: `Siap PSB SMP: TA ${smpTargetTa}`,
      smaBadgeLabel: `Siap PSB SMA: TA ${smaTargetTa}`,
      isVerifiedGrade: true,
    };
  }

  // 6. Belum Sekolah / PAUD / Pra-Sekolah / Balita
  if (
    lower.includes('paud') ||
    lower.includes('belum sekolah') ||
    lower.includes('pra-sekolah') ||
    lower.includes('balita')
  ) {
    const smpStart = baseStart + 9;
    const smaStart = smpStart + 3;
    const smpTargetTa = `${smpStart}/${smpStart + 1}`;
    const smaTargetTa = `${smaStart}/${smaStart + 1}`;
    return {
      actualGrade: 'Pra-Sekolah / Balita',
      gradeLabel: 'Pra-Sekolah / Balita',
      activeAcademicYear,
      smpTargetTa,
      smaTargetTa,
      defaultTargetYear: smpTargetTa,
      defaultTargetLevel: 'SMP IT',
      smpBadgeLabel: `Siap PSB SMP: TA ${smpTargetTa}`,
      smaBadgeLabel: `Siap PSB SMA: TA ${smaTargetTa}`,
      isVerifiedGrade: true,
    };
  }

  return null;
}

export function getSiblingKkCheckSummary(
  applicant: Pick<
    Applicant,
    'youngerSiblings' | 'hasNoYoungerSibling' | 'reRegistrationDocs'
  >
): {
  siblingCount: number;
  hasNoYoungerSibling: boolean;
  isKkChecked: boolean;
  isDone: boolean;
  needsCheck: boolean;
} {
  const siblingCount = normalizeYoungerSiblings(
    applicant.youngerSiblings
  ).filter((s) => s.name.length >= 2 || /^\d{4}$/.test(s.birthYear)).length;
  const hasNoYoungerSibling = applicant.hasNoYoungerSibling === true;
  const isKkChecked = normalizeReRegistrationDocs(
    applicant.reRegistrationDocs
  ).fc_kk;
  const isDone = siblingCount > 0 || hasNoYoungerSibling;
  return {
    siblingCount,
    hasNoYoungerSibling,
    isKkChecked,
    isDone,
    needsCheck: isKkChecked && !isDone,
  };
}

export interface SiblingPsbEstimate {
  birthYear: number;
  ageInActiveTa: number;
  activeAcademicYear: string;
  psbAcademicYear: string;
  currentGradeLabel: string;
  smpStartYear: number | null;
  smaStartYear: number | null;
  smpTargetTa: string | null;
  smaTargetTa: string | null;
  smpBadgeLabel: string | null;
  smaBadgeLabel: string | null;
  isBelowSmpAge: boolean;
  estimatedSdGradeLabel: string;
  defaultTargetYear: string | null;
  defaultTargetLevel: TargetLevel | null;
}

export function estimateSiblingPsbYears(
  birthYearInput: string | number | undefined | null,
  referenceDate = new Date()
): SiblingPsbEstimate | null {
  const clean = String(birthYearInput ?? '').trim();
  if (!/^\d{4}$/.test(clean)) return null;
  const birthYear = Number(clean);
  if (!Number.isFinite(birthYear) || birthYear < 1990 || birthYear > 2050) {
    return null;
  }

  const {
    activeStartYear,
    activeAcademicYear,
    psbAcademicYear,
  } = getCurrentActiveAcademicYearInfo(referenceDate);

  // Patokan Usia berdasarkan TA Aktif: Usia = tahunAwal_TA_Aktif - TahunLahir
  const age = activeStartYear - birthYear;

  let currentGradeLabel: string;
  let smpStartYear: number | null = null;
  let smaStartYear: number | null = null;
  let isBelowSmpAge = false;

  if (age < 4) {
    currentGradeLabel = 'Pra-Sekolah / Balita';
    smpStartYear = birthYear + 12;
    smaStartYear = smpStartYear + 3;
    isBelowSmpAge = true;
  } else if (age === 4) {
    currentGradeLabel = 'TK A';
    smpStartYear = activeStartYear + 8;
    smaStartYear = smpStartYear + 3;
    isBelowSmpAge = true;
  } else if (age === 5) {
    currentGradeLabel = 'TK B';
    smpStartYear = activeStartYear + 7;
    smaStartYear = smpStartYear + 3;
    isBelowSmpAge = true;
  } else if (age >= 6 && age <= 11) {
    const sdGrade = age - 5; // usia 6 = Kelas 1 SD, usia 11 = Kelas 6 SD
    currentGradeLabel = `Kelas ${sdGrade} SD`;
    smpStartYear = activeStartYear + (7 - sdGrade);
    smaStartYear = smpStartYear + 3;
    isBelowSmpAge = true;
  } else if (age >= 12 && age <= 14) {
    const smpGrade = age - 5; // usia 12 = Kelas 7 SMP, usia 14 = Kelas 9 SMP
    currentGradeLabel = `Kelas ${smpGrade} SMP`;
    smpStartYear = null;
    smaStartYear = activeStartYear + (10 - smpGrade);
    isBelowSmpAge = false;
  } else if (age >= 15 && age <= 17) {
    const smaGrade = age - 5; // usia 15 = Kelas 10 SMA, usia 17 = Kelas 12 SMA
    currentGradeLabel = `Kelas ${smaGrade} SMA`;
    smpStartYear = null;
    smaStartYear = null;
    isBelowSmpAge = false;
  } else {
    currentGradeLabel = 'Lulus / Alumni';
    smpStartYear = null;
    smaStartYear = null;
    isBelowSmpAge = false;
  }

  const smpTargetTa =
    smpStartYear !== null ? `${smpStartYear}/${smpStartYear + 1}` : null;
  const smaTargetTa =
    smaStartYear !== null ? `${smaStartYear}/${smaStartYear + 1}` : null;

  const defaultTargetYear = smpTargetTa || smaTargetTa || null;
  const defaultTargetLevel: TargetLevel | null = smpTargetTa
    ? 'SMP IT'
    : smaTargetTa
      ? 'SMA IT'
      : null;

  return {
    birthYear,
    ageInActiveTa: age,
    activeAcademicYear,
    psbAcademicYear,
    currentGradeLabel,
    smpStartYear,
    smaStartYear,
    smpTargetTa,
    smaTargetTa,
    smpBadgeLabel: smpTargetTa ? `Siap PSB SMP: TA ${smpTargetTa}` : null,
    smaBadgeLabel: smaTargetTa ? `Siap PSB SMA: TA ${smaTargetTa}` : null,
    isBelowSmpAge,
    estimatedSdGradeLabel: `Perkiraan saat ini: ${currentGradeLabel}`,
    defaultTargetYear,
    defaultTargetLevel,
  };
}

export const INITIAL_PAYMENT_STATUS_OPTIONS: PaymentStatus[] = [
  'belum_bayar',
  'lunas_pendaftaran',
];

export const PAYMENT_STATUS_OPTIONS: PaymentStatus[] = [
  'belum_bayar',
  'lunas_pendaftaran',
  'cicilan_daftar_ulang',
  'lunas_daftar_ulang',
];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  belum_bayar: 'Belum Bayar',
  lunas_pendaftaran: 'Lunas Pendaftaran',
  cicilan_daftar_ulang: 'Cicilan Daftar Ulang',
  lunas_daftar_ulang: 'Lunas Daftar Ulang',
};

export function normalizePaymentStatus(value: unknown): PaymentStatus {
  if (
    value === 'belum_bayar' ||
    value === 'lunas_pendaftaran' ||
    value === 'cicilan_daftar_ulang' ||
    value === 'lunas_daftar_ulang'
  ) {
    return value;
  }
  return DEFAULT_PAYMENT_STATUS;
}

export function normalizeRegistrationFee(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.min(100000000, Math.max(0, Math.round(value)));
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) {
      return Math.min(100000000, Math.max(0, Math.round(parsed)));
    }
  }
  return DEFAULT_REGISTRATION_FEE;
}

export function normalizeAnnualFeeAmount(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.min(500000000, Math.max(0, Math.round(value)));
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) {
      return Math.min(500000000, Math.max(0, Math.round(parsed)));
    }
  }
  return 0;
}

export function normalizeAnnualFeePayments(
  value: unknown
): AnnualFeePaymentEntry[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object'
    )
    .slice(0, 50)
    .map((item, idx) => ({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim().slice(0, 64)
          : `pay_${idx + 1}`,
      amount: normalizeAnnualFeeAmount(item.amount),
      date:
        typeof item.date === 'string' && item.date.trim()
          ? item.date.trim().slice(0, 20)
          : '',
      note:
        typeof item.note === 'string'
          ? item.note.trim().slice(0, 200)
          : '',
      recordedBy:
        typeof item.recordedBy === 'string'
          ? item.recordedBy.trim().slice(0, 150)
          : '',
    }))
    .filter((entry) => entry.amount > 0 || entry.note.length > 0);
}

export function isAnakKaryawanPromoName(promoName: unknown): boolean {
  return (
    typeof promoName === 'string' && /anak\s*karyawan/i.test(promoName.trim())
  );
}

export function parsePromoNominalDiscount(
  promoBenefit: string,
  promoName = ''
): number {
  const cleanBenefit = (promoBenefit || '').trim();
  if (!cleanBenefit) return 0;

  // Strip percentage expressions & academic years so e.g. "50%" or "2026/2027" is never treated as nominal Rp
  const sanitized = cleanBenefit
    .replace(/\d+(?:[.,]\d+)?\s*%/g, ' ')
    .replace(/\b20\d{2}\s*\/\s*20\d{2}\b/g, ' ');

  const jtMatch = sanitized.match(/(\d+(?:[.,]\d+)?)\s*(?:juta|jt)\b/i);
  if (jtMatch) {
    const val = Number(jtMatch[1].replace(',', '.'));
    if (Number.isFinite(val) && val > 0) {
      return normalizeAnnualFeeAmount(Math.round(val * 1_000_000));
    }
  }

  const rbMatch = sanitized.match(/(\d+(?:[.,]\d+)?)\s*(?:ribu|rb)\b/i);
  if (rbMatch) {
    const val = Number(rbMatch[1].replace(',', '.'));
    if (Number.isFinite(val) && val > 0) {
      return normalizeAnnualFeeAmount(Math.round(val * 1_000));
    }
  }

  const rpMatch = sanitized.match(/rp\.?\s*([\d.,]+)/i);
  if (rpMatch) {
    const digitsOnly = rpMatch[1].replace(/[.,]00$/, '').replace(/[.,]/g, '');
    const val = Number(digitsOnly);
    if (Number.isFinite(val) && val > 0) {
      return normalizeAnnualFeeAmount(val);
    }
  }

  if (isAnakKaryawanPromoName(promoName)) {
    const groupedMatch = sanitized.match(/\b(\d{1,3}(?:[.,]\d{3})+)\b/);
    if (groupedMatch) {
      const val = Number(groupedMatch[1].replace(/[.,]/g, ''));
      if (Number.isFinite(val) && val > 0) {
        return normalizeAnnualFeeAmount(val);
      }
    }

    const plainLargeMatch = sanitized.match(/\b(\d{5,9})\b/);
    if (plainLargeMatch) {
      const val = Number(plainLargeMatch[1]);
      if (Number.isFinite(val) && val >= 10_000) {
        return normalizeAnnualFeeAmount(val);
      }
    }
  }

  return 0;
}

export function extractPromoDiscountTag(promoBenefit: string): string {
  const clean = (promoBenefit || '').trim();
  if (!clean) return '0%';
  const pctMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (pctMatch) {
    return `${pctMatch[1]}%`;
  }
  if (/gratis/i.test(clean)) return 'Gratis / 100%';
  if (/tanpa\s*potongan|reguler|standar/i.test(clean)) return '0%';
  const nominal = parsePromoNominalDiscount(clean, 'Promo Anak Karyawan');
  if (nominal > 0) {
    return formatRupiah(nominal);
  }
  return clean;
}

export function parsePromoDiscountPercent(
  promoBenefit: string,
  promoName = ''
): number {
  const cleanBenefit = (promoBenefit || '').trim();
  const pctMatch = cleanBenefit.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (pctMatch) {
    const val = Number(pctMatch[1].replace(',', '.'));
    if (Number.isFinite(val)) {
      return Math.min(100, Math.max(0, val));
    }
  }
  if (/\bgratis\b/i.test(cleanBenefit)) {
    return 100;
  }
  if (/tanpa\s*potongan|tidak\s*ada\s*potongan/i.test(cleanBenefit)) {
    return 0;
  }
  const cleanPromo = (promoName || '').trim();
  const namePctMatch = cleanPromo.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (namePctMatch) {
    const val = Number(namePctMatch[1].replace(',', '.'));
    if (Number.isFinite(val)) {
      return Math.min(100, Math.max(0, val));
    }
  }
  return 0;
}

export interface AnnualFeeSummary {
  baseTariff: number;
  uangBangunanBase: number;
  isExternalTrack: boolean;
  internalDiscountScheme: InternalDiscountScheme;
  discountPct: number;
  hasNominalPromoDiscount: boolean;
  discountAmount: number;
  netBill: number;
  paidAmount: number;
  remainingAmount: number;
  progressPct: number;
  recommendedStatus: PaymentStatus;
  tariffConfigured: boolean;
}

export function computeAnnualFeeSummary(
  applicant: Pick<
    Applicant,
    | 'promoBenefit'
    | 'promoName'
    | 'annualFeePaidAmount'
    | 'annualFeePayments'
    | 'internalDiscountScheme'
    | 'internalCustomDiscountAmount'
    | 'paymentStatus'
    | 'track'
    | 'registrationFeeAmount'
  >,
  baseTariffInput: number,
  uangBangunanBaseInput = DEFAULT_UANG_BANGUNAN_BASE
): AnnualFeeSummary {
  const baseTariff = normalizeAnnualFeeAmount(baseTariffInput);
  const uangBangunanBase = normalizeAnnualFeeAmount(uangBangunanBaseInput);
  const isExternalTrack = applicant.track !== 'internal_sma';
  let internalDiscountScheme = normalizeInternalDiscountScheme(
    applicant.internalDiscountScheme
  );

  let discountPct = 0;
  let discountAmount = 0;
  let hasNominalPromoDiscount = false;

  if (isExternalTrack) {
    // Eksternal: persentase promo memotong Uang Bangunan, kecuali Promo Anak Karyawan dengan nominal potongan spesifik
    discountPct = parsePromoDiscountPercent(
      applicant.promoBenefit,
      applicant.promoName
    );
    const nominalPromoDiscount =
      discountPct === 0 && isAnakKaryawanPromoName(applicant.promoName)
        ? parsePromoNominalDiscount(applicant.promoBenefit, applicant.promoName)
        : 0;

    if (nominalPromoDiscount > 0) {
      hasNominalPromoDiscount = true;
      discountAmount =
        baseTariff > 0 ? Math.min(baseTariff, nominalPromoDiscount) : 0;
    } else {
      const discountEligibleBase = Math.min(baseTariff, uangBangunanBase);
      discountAmount = Math.round((discountEligibleBase * discountPct) / 100);
    }
  } else {
    // Internal: hanya boleh memilih 1 skema potongan tunggal (anti double promo & tanpa diskon %)
    let rawInternalDiscount = 0;
    if (
      internalDiscountScheme === 'juara_kelas' ||
      internalDiscountScheme === 'tasmi_7_juz'
    ) {
      rawInternalDiscount = INTERNAL_FIXED_DISCOUNT_AMOUNT;
    } else if (internalDiscountScheme === 'anak_karyawan') {
      const customAmount = normalizeAnnualFeeAmount(
        applicant.internalCustomDiscountAmount
      );
      if (customAmount > 0) {
        rawInternalDiscount = customAmount;
      } else if (isAnakKaryawanPromoName(applicant.promoName)) {
        rawInternalDiscount = parsePromoNominalDiscount(
          applicant.promoBenefit,
          applicant.promoName
        );
        hasNominalPromoDiscount = rawInternalDiscount > 0;
      }
    } else if (isAnakKaryawanPromoName(applicant.promoName)) {
      const promoNominal = parsePromoNominalDiscount(
        applicant.promoBenefit,
        applicant.promoName
      );
      if (promoNominal > 0) {
        internalDiscountScheme = 'anak_karyawan';
        rawInternalDiscount = promoNominal;
        hasNominalPromoDiscount = true;
      }
    }
    discountAmount = baseTariff > 0 ? Math.min(baseTariff, rawInternalDiscount) : 0;
  }

  const netBill = Math.max(0, baseTariff - discountAmount);

  const paymentsSum = Array.isArray(applicant.annualFeePayments)
    ? applicant.annualFeePayments.reduce(
        (sum, p) => sum + normalizeAnnualFeeAmount(p.amount),
        0
      )
    : 0;
  const rawPaid =
    applicant.annualFeePaidAmount !== undefined
      ? normalizeAnnualFeeAmount(applicant.annualFeePaidAmount)
      : paymentsSum;
  const paidAmount = Math.max(rawPaid, paymentsSum);

  const remainingAmount = Math.max(0, netBill - paidAmount);

  let progressPct = 0;
  if (baseTariff > 0) {
    if (netBill === 0) {
      progressPct =
        paidAmount > 0 || applicant.paymentStatus === 'lunas_daftar_ulang'
          ? 100
          : 0;
    } else if (paidAmount >= netBill) {
      progressPct = 100;
    } else if (paidAmount > 0) {
      progressPct = Math.min(99, Math.floor((paidAmount / netBill) * 100));
    } else if (applicant.paymentStatus === 'lunas_daftar_ulang') {
      progressPct = 100;
    }
  } else if (applicant.paymentStatus === 'lunas_daftar_ulang') {
    progressPct = 100;
  }

  let recommendedStatus: PaymentStatus = applicant.paymentStatus;
  if (baseTariff > 0) {
    if (progressPct >= 100) {
      recommendedStatus = 'lunas_daftar_ulang';
    } else if (paidAmount > 0) {
      recommendedStatus = 'cicilan_daftar_ulang';
    } else if (
      applicant.paymentStatus === 'cicilan_daftar_ulang' ||
      applicant.paymentStatus === 'lunas_daftar_ulang'
    ) {
      recommendedStatus =
        applicant.track === 'internal_sma' || applicant.registrationFeeAmount > 0
          ? 'lunas_pendaftaran'
          : 'belum_bayar';
    }
  }

  return {
    baseTariff,
    uangBangunanBase,
    isExternalTrack,
    internalDiscountScheme,
    discountPct,
    hasNominalPromoDiscount,
    discountAmount,
    netBill,
    paidAmount,
    remainingAmount,
    progressPct,
    recommendedStatus,
    tariffConfigured: baseTariff > 0,
  };
}

export function formatRupiah(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `Rp ${safeAmount.toLocaleString('id-ID')}`;
}

export const LEAD_CATEGORY_LABELS: Record<LeadCategory, string> = {
  kontak_baru: 'Kontak Baru',
  kontak_lama_bertanya: 'Kontak Lama Bertanya Kembali',
  wali_santri_mendaftar_kembali: 'Wali Santri Terdata Mendaftar Kembali',
};

export const LEAD_FOLLOWUP_LABELS: Record<LeadFollowUpStatus, string> = {
  sudah_diinfo: 'Sudah Di-info / Tanya-tanya',
  berminat: 'Berminat Mendaftar',
  dikonversi: 'Sudah Mendaftar',
  tidak_lanjut: 'Tidak Lanjut',
};

export const DEFAULT_PROMO_BENEFIT = 'Potongan 60% uang bangunan';
export const PROMO_INTERNAL_NAME = 'Promo Internal';
export const PROMO_INTERNAL_BENEFIT = 'Potongan sesuai skema internal TU';
export const PROMO_KELUARGA_JAUH_NAME = 'Promo Keluarga Jauh Karyawan';
export const PROMO_KELUARGA_JAUH_BENEFIT = 'Potongan 70% uang bangunan';
export const PROMO_MAHROM_LEGACY_NAME = 'Promo Mahrom Alumni';
export const PROMO_MAHROM_ALUMNI_NAME = 'Promo Adik kandung/Mahrom Alumni';

export const PROMO_BENEFIT_PRESETS: string[] = [
  'Potongan 80% uang bangunan',
  'Potongan 70% uang bangunan',
  'Potongan 60% uang bangunan',
  'Potongan 50% uang bangunan',
  'Potongan 40% uang bangunan',
];

const LEGACY_PROMO_BENEFITS = new Set([
  'Biaya Pendidikan Standar',
  'Potongan sesuai ketentuan Program Promo Awal Tahun',
  'Potongan Biaya Masuk Rp 500.000',
  'Potongan Biaya Masuk Rp 1.000.000',
  'Potongan Biaya Masuk Rp 1.500.000',
  'Potongan Biaya Masuk Rp 2.000.000',
  'Potongan 25% Dana Pembangunan / DSP',
  'Potongan 50% Dana Pembangunan / DSP',
  'Gratis Formulir / Biaya Pendaftaran',
]);

export function isLegacyPromoBenefit(value: string | undefined | null): boolean {
  const trimmed = (value || '').trim();
  if (!trimmed) return true;
  return LEGACY_PROMO_BENEFITS.has(trimmed);
}

export function isStandardPromoBenefitPreset(
  value: string | undefined | null
): boolean {
  const trimmed = (value || '').trim().toLowerCase();
  return PROMO_BENEFIT_PRESETS.some((p) => p.toLowerCase() === trimmed);
}

export function normalizePromoName(promoName: unknown): string {
  const trimmed = typeof promoName === 'string' ? promoName.trim() : '';
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (
    lower === PROMO_MAHROM_LEGACY_NAME.toLowerCase() ||
    lower === PROMO_MAHROM_ALUMNI_NAME.toLowerCase()
  ) {
    return PROMO_MAHROM_ALUMNI_NAME;
  }
  return trimmed;
}

export function shouldMigrateMahromAlumniPromo(promoName: unknown): boolean {
  const trimmed = typeof promoName === 'string' ? promoName.trim() : '';
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  return (
    lower === PROMO_MAHROM_LEGACY_NAME.toLowerCase() ||
    (lower === PROMO_MAHROM_ALUMNI_NAME.toLowerCase() &&
      trimmed !== PROMO_MAHROM_ALUMNI_NAME)
  );
}

export const PROMO_OPTIONS: Array<{ name: string; benefit: string }> = [
  {
    name: PROMO_INTERNAL_NAME,
    benefit: PROMO_INTERNAL_BENEFIT,
  },
  {
    name: 'Promo Keluarga Dekat Karyawan',
    benefit: DEFAULT_PROMO_BENEFIT,
  },
  {
    name: PROMO_KELUARGA_JAUH_NAME,
    benefit: PROMO_KELUARGA_JAUH_BENEFIT,
  },
  {
    name: 'Promo Anak Karyawan',
    benefit: DEFAULT_PROMO_BENEFIT,
  },
  {
    name: 'Promo Adik Kandung Santri',
    benefit: DEFAULT_PROMO_BENEFIT,
  },
  {
    name: PROMO_MAHROM_ALUMNI_NAME,
    benefit: DEFAULT_PROMO_BENEFIT,
  },
  {
    name: 'Promo September',
    benefit: DEFAULT_PROMO_BENEFIT,
  },
  {
    name: 'Promo Oktober',
    benefit: DEFAULT_PROMO_BENEFIT,
  },
  {
    name: 'Promo November',
    benefit: DEFAULT_PROMO_BENEFIT,
  },
  {
    name: 'Promo Putra Daerah dan Priangan Timur',
    benefit: DEFAULT_PROMO_BENEFIT,
  },
  {
    name: 'Promo Anak Guru',
    benefit: DEFAULT_PROMO_BENEFIT,
  },
  {
    name: 'Promo Hafalan 1 Juz atau Juara 123',
    benefit: DEFAULT_PROMO_BENEFIT,
  },
  {
    name: 'Reguler / Tanpa Promo',
    benefit: DEFAULT_PROMO_BENEFIT,
  },
];

export function getDefaultPromoBenefitForName(promoName: string): string {
  const cleanName = normalizePromoName(promoName).toLowerCase();
  const matched = PROMO_OPTIONS.find((p) => p.name.toLowerCase() === cleanName);
  return matched ? matched.benefit : DEFAULT_PROMO_BENEFIT;
}

export function shouldMigrateKeluargaJauhPromoTo70(
  promoName: unknown,
  promoBenefit: unknown
): boolean {
  const cleanName =
    typeof promoName === 'string' ? promoName.trim().toLowerCase() : '';
  if (cleanName !== PROMO_KELUARGA_JAUH_NAME.toLowerCase()) {
    return false;
  }
  const cleanBenefit =
    typeof promoBenefit === 'string'
      ? promoBenefit
          .replace(/[\r\n]+/g, ' ')
          .replace(/\s{2,}/g, ' ')
          .trim()
      : '';
  if (cleanBenefit === PROMO_KELUARGA_JAUH_BENEFIT) {
    return false;
  }
  return (
    cleanBenefit === '' ||
    isLegacyPromoBenefit(cleanBenefit) ||
    parsePromoDiscountPercent(cleanBenefit, promoName as string) === 60
  );
}

export const SIBLING_INFO_SOURCE = 'Saudara Kandung Santri';

export const INFO_SOURCE_OPTIONS: string[] = [
  'Santri Internal Kelas IX',
  'Website Pesantren',
  'Media Sosial (IG / TikTok / YouTube)',
  'Saudara Kandung Santri',
  'Saudara / Kerabat',
  'Roadshow / Kunjungan Sekolah',
  'Survey Langsung',
  'Rekan Kerja / Teman',
  'Brosur / Spanduk',
  'Khidmatul Mujtama',
];

const SIBLING_EXACT_ALIASES = new Set([
  'saudara kandung',
  'saudara kandung santri',
  'adik kandung',
  'adik kandung santri',
  'kakak kandung',
  'kakak kandung santri',
]);

export function normalizeInfoSourceOption(raw: unknown): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase().replace(/\s+/g, ' ');
  if (SIBLING_EXACT_ALIASES.has(lower)) {
    return SIBLING_INFO_SOURCE;
  }
  const canonicalMatch = INFO_SOURCE_OPTIONS.find(
    (opt) => opt.toLowerCase() === lower
  );
  return canonicalMatch || trimmed;
}

const SIBLING_CLUE_REGEX =
  /\b(adik|kakak|saudara\s+kandung|kandung|santri\s+kelas)\b/i;

export function shouldMigrateApplicantInfoSourceToSibling(raw: {
  infoSource?: unknown;
  infoSourceDetail?: unknown;
  promoName?: unknown;
  track?: unknown;
  followUpNotes?: unknown;
}): boolean {
  const infoSource =
    typeof raw.infoSource === 'string' ? raw.infoSource.trim() : '';
  if (infoSource === SIBLING_INFO_SOURCE) {
    return false;
  }
  if (SIBLING_EXACT_ALIASES.has(infoSource.toLowerCase().replace(/\s+/g, ' '))) {
    return true;
  }

  const promoName =
    typeof raw.promoName === 'string' ? raw.promoName.trim() : '';
  const track = typeof raw.track === 'string' ? raw.track.trim() : '';
  const detail =
    typeof raw.infoSourceDetail === 'string' ? raw.infoSourceDetail.trim() : '';
  const notes =
    typeof raw.followUpNotes === 'string' ? raw.followUpNotes.trim() : '';

  const isBlankOrGeneric =
    !infoSource ||
    infoSource === 'Lainnya' ||
    infoSource === 'Saudara / Kerabat';

  if (promoName === 'Promo Adik Kandung Santri') {
    return isBlankOrGeneric || track !== 'internal_sma';
  }

  if (infoSource === 'Saudara / Kerabat') {
    return SIBLING_CLUE_REGEX.test(`${detail} ${notes}`);
  }

  return false;
}

export function shouldMigrateLeadInfoSourceToSibling(raw: {
  infoSource?: unknown;
  infoSourceDetail?: unknown;
  leadCategory?: unknown;
  existingSantriRef?: unknown;
  inquirySummary?: unknown;
  promoInterest?: unknown;
}): boolean {
  const infoSource =
    typeof raw.infoSource === 'string' ? raw.infoSource.trim() : '';
  if (infoSource === SIBLING_INFO_SOURCE) {
    return false;
  }
  if (SIBLING_EXACT_ALIASES.has(infoSource.toLowerCase().replace(/\s+/g, ' '))) {
    return true;
  }

  const leadCategory =
    typeof raw.leadCategory === 'string' ? raw.leadCategory.trim() : '';
  const existingSantriRef =
    typeof raw.existingSantriRef === 'string'
      ? raw.existingSantriRef.trim()
      : '';
  const detail =
    typeof raw.infoSourceDetail === 'string' ? raw.infoSourceDetail.trim() : '';
  const summary =
    typeof raw.inquirySummary === 'string' ? raw.inquirySummary.trim() : '';
  const promoInterest =
    typeof raw.promoInterest === 'string' ? raw.promoInterest.trim() : '';

  const isBlankOrGeneric =
    !infoSource ||
    infoSource === 'Lainnya' ||
    infoSource === 'Saudara / Kerabat';

  if (leadCategory === 'wali_santri_mendaftar_kembali') {
    return isBlankOrGeneric;
  }

  if (infoSource === 'Saudara / Kerabat') {
    return (
      existingSantriRef.length > 0 ||
      SIBLING_CLUE_REGEX.test(`${detail} ${summary} ${promoInterest}`)
    );
  }

  return false;
}

export function getInfoSourceDetailHint(source: string): {
  label: string;
  placeholder: string;
} {
  switch (normalizeInfoSourceOption(source)) {
    case 'Santri Internal Kelas IX':
      return {
        label: 'Detail Santri Internal / Kelas',
        placeholder: 'Contoh: Ahmad Fauzan (Kelas 9A Putra)',
      };
    case 'Website Pesantren':
      return {
        label: 'Detail Halaman / Pencarian Website',
        placeholder: 'Contoh: Google Search / Halaman Info PPDB',
      };
    case 'Media Sosial (IG / TikTok / YouTube)':
      return {
        label: 'Detail Platform & Akun Medsos',
        placeholder: 'Contoh: Instagram @ummulquro / TikTok Reels / YouTube',
      };
    case 'Saudara Kandung Santri':
      return {
        label: 'Nama & Kelas Saudara Kandung di Pesantren',
        placeholder: 'Contoh: Kakak — Ahmad Fauzan (Kelas 10 SMA IT)',
      };
    case 'Saudara / Kerabat':
      return {
        label: 'Nama Saudara / Kerabat yang Menginfokan',
        placeholder: 'Contoh: Paman Budi / Sepupu / Alumni 2024',
      };
    case 'Roadshow / Kunjungan Sekolah':
      return {
        label: 'Detail Sekolah Kunjungan / Pemateri',
        placeholder: 'Contoh: SDN 1 Tasikmalaya / Tim Roadshow Putra',
      };
    case 'Survey Langsung':
      return {
        label: 'Detail Survey / Petugas Penerima',
        placeholder: 'Contoh: Datang langsung ke kantor PSB (Ust. Ridwan)',
      };
    case 'Rekan Kerja / Teman':
      return {
        label: 'Nama Rekan Kerja / Teman',
        placeholder: 'Contoh: Ibu Dewi (rekan kerja orang tua)',
      };
    case 'Brosur / Spanduk':
      return {
        label: 'Lokasi Spanduk / Brosur',
        placeholder: 'Contoh: Spanduk Simpang Singaparna / Brosur Masjid',
      };
    case 'Khidmatul Mujtama':
      return {
        label: 'Detail Program / Lokasi Khidmatul Mujtama',
        placeholder: 'Contoh: Lokasi desa pengabdian / nama santri atau panitia',
      };
    default:
      return {
        label: 'Detail Tambahan Sumber Informasi',
        placeholder: 'Tuliskan nama pemberi info, kanal spesifik, atau keterangan',
      };
  }
}

export const DOUBT_REASON_CATEGORIES: string[] = [
  'Pertimbangan Biaya Pendidikan',
  'Jarak Domisili & Akses Transportasi',
  'Kesiapan Santri Tinggal di Asrama',
  'Menunggu Diskusi Keluarga Besar',
  'Membandingkan dengan Sekolah Negeri / Lain',
  'Jadwal Tes Seleksi Berbenturan',
  'Lainnya',
];

export const WITHDRAWAL_REASON_CATEGORIES: string[] = [
  'Diterima di Sekolah Negeri / Unggulan Lain',
  'Kendala Finansial Keluarga',
  'Santri Belum Siap Berpisah / Asrama',
  'Pindah Domisili / Tugas Orang Tua',
  'Memilih Pesantren / Sekolah Lain',
  'Kondisi Kesehatan / Alasan Pribadi',
  'Lainnya',
];
