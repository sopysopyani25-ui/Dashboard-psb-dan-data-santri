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

export type LeadCategory =
  | 'kontak_baru'
  | 'kontak_lama_bertanya'
  | 'wali_santri_mendaftar_kembali';

export type LeadFollowUpStatus =
  | 'baru_masuk'
  | 'sedang_follow_up'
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
  parentName: string;
  parentPhone: string;
  status: RegistrationStatus;
  statusCategoryReason: string;
  statusReason: string;
  selectionSchedule: string;
  followUpNotes: string;
  linkedLeadId: string;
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
  parentName: string;
  parentPhone: string;
  status: RegistrationStatus;
  statusCategoryReason: string;
  statusReason: string;
  selectionSchedule: string;
  followUpNotes: string;
  linkedLeadId: string;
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
  promoInterest: string;
  existingSantriRef: string;
  inquirySummary: string;
  followUpStatus: LeadFollowUpStatus;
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
  promoInterest: string;
  existingSantriRef: string;
  inquirySummary: string;
  followUpStatus: LeadFollowUpStatus;
  convertedApplicantId: string;
}

export const DEFAULT_ACADEMIC_YEAR = '2026/2027';

export const PRESET_ACADEMIC_YEARS = ['2025/2026', '2026/2027', '2027/2028'];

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

export const LEAD_CATEGORY_LABELS: Record<LeadCategory, string> = {
  kontak_baru: 'Kontak Baru',
  kontak_lama_bertanya: 'Kontak Lama Bertanya Kembali',
  wali_santri_mendaftar_kembali: 'Wali Santri Terdata Mendaftar Kembali',
};

export const LEAD_FOLLOWUP_LABELS: Record<LeadFollowUpStatus, string> = {
  baru_masuk: 'Baru Masuk',
  sedang_follow_up: 'Sedang Follow-up',
  berminat: 'Berminat Daftar',
  dikonversi: 'Sudah Jadi Pendaftar',
  tidak_lanjut: 'Tidak Lanjut',
};

export const PROMO_OPTIONS: Array<{ name: string; benefit: string }> = [
  { name: 'Early Bird Gelombang 1', benefit: 'Potongan Uang Pangkal 25%' },
  { name: 'Promo Internal Alumni SMP IT', benefit: 'Bebas Biaya Formulir & Potongan Gedung 30%' },
  { name: 'Beasiswa Tahfidz Qur\'an', benefit: 'Potongan SPP / Uang Pangkal s.d. 50%' },
  { name: 'Diskon Saudara Kandung', benefit: 'Potongan Uang Pangkal 15% (Anak ke-2+)' },
  { name: 'Jalur Prestasi Akademik & Lomba', benefit: 'Potongan Biaya Masuk 20%' },
  { name: 'Reguler / Tanpa Promo', benefit: 'Biaya Pendidikan Standar' },
];

export const INFO_SOURCE_OPTIONS: string[] = [
  'Santri / Alumni SMP IT Internal',
  'Wali Santri Terdata / Saudara',
  'Instagram / TikTok Pesantren',
  'WhatsApp Broadcast / Status',
  'Website Resmi Pesantren',
  'Kunjungan Sekolah / Edufair',
  'Rekomendasi Guru / Ustadz',
  'Brosur / Spanduk Wilayah',
];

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
