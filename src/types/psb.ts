import { Timestamp } from 'firebase/firestore';

export type Gender = 'Putra' | 'Putri';

export type RegistrationTrack = 'internal_sma' | 'eksternal_smp' | 'eksternal_sma';

export type TargetLevel = 'SMP IT' | 'SMA IT';

export type OriginSchoolLevel =
  | 'SD / MI'
  | 'SMP IT (Internal)'
  | 'SMP / MTs (Eksternal)'
  | 'PKBM / Lainnya';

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

export interface Applicant {
  id: string;
  academicYear: string;
  registrationCode: string;
  fullName: string;
  gender: Gender;
  track: RegistrationTrack;
  targetLevel: TargetLevel;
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
  followUpNotes: string;
  linkedLeadId: string;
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
  followUpNotes: string;
  linkedLeadId: string;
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
  | 'analytics';

export const TRACK_LABELS: Record<RegistrationTrack, string> = {
  internal_sma: 'Internal SMP IT → SMA IT (Kelas 9)',
  eksternal_smp: 'Eksternal → SMP IT',
  eksternal_sma: 'Eksternal → SMA IT',
};

export const STATUS_LABELS: Record<RegistrationStatus, string> = {
  mendaftar: 'Mendaftar',
  ragu: 'Ragu-ragu',
  tes_seleksi: 'Tes Seleksi',
  diterima: 'Diterima',
  mengundurkan_diri: 'Mengundurkan Diri',
};

export const DEFAULT_PAYMENT_STATUS: PaymentStatus = 'belum_bayar';
export const DEFAULT_REGISTRATION_FEE = 300000;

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
  dikonversi: 'Sudah Jadi Pendaftar',
  tidak_lanjut: 'Tidak Lanjut',
};

export const DEFAULT_PROMO_BENEFIT = 'Potongan 60% uang bangunan';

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

export const PROMO_OPTIONS: Array<{ name: string; benefit: string }> = [
  {
    name: 'Promo Keluarga Dekat Karyawan',
    benefit: DEFAULT_PROMO_BENEFIT,
  },
  {
    name: 'Promo Keluarga Jauh Karyawan',
    benefit: DEFAULT_PROMO_BENEFIT,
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
    name: 'Promo Mahrom Alumni',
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
