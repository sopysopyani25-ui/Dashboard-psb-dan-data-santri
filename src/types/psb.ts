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

export const PROMO_OPTIONS: Array<{ name: string; benefit: string }> = [
  {
    name: 'Promo Keluarga Dekat Karyawan',
    benefit: 'Potongan sesuai ketentuan Program Promo Awal Tahun',
  },
  {
    name: 'Promo Keluarga Jauh Karyawan',
    benefit: 'Potongan sesuai ketentuan Program Promo Awal Tahun',
  },
  {
    name: 'Promo Anak Karyawan',
    benefit: 'Potongan sesuai ketentuan Program Promo Awal Tahun',
  },
  {
    name: 'Promo Adik Kandung Santri',
    benefit: 'Potongan sesuai ketentuan Program Promo Awal Tahun',
  },
  {
    name: 'Promo Mahrom Alumni',
    benefit: 'Potongan sesuai ketentuan Program Promo Awal Tahun',
  },
  {
    name: 'Promo September',
    benefit: 'Potongan sesuai ketentuan Program Promo Awal Tahun',
  },
  {
    name: 'Promo Oktober',
    benefit: 'Potongan sesuai ketentuan Program Promo Awal Tahun',
  },
  {
    name: 'Promo November',
    benefit: 'Potongan sesuai ketentuan Program Promo Awal Tahun',
  },
  {
    name: 'Promo Putra Daerah dan Priangan Timur',
    benefit: 'Potongan sesuai ketentuan Program Promo Awal Tahun',
  },
  {
    name: 'Promo Anak Guru',
    benefit: 'Potongan sesuai ketentuan Program Promo Awal Tahun',
  },
  {
    name: 'Promo Hafalan 1 Juz atau Juara 123',
    benefit: 'Potongan sesuai ketentuan Program Promo Awal Tahun',
  },
  {
    name: 'Reguler / Tanpa Promo',
    benefit: 'Biaya Pendidikan Standar',
  },
];

export const INFO_SOURCE_OPTIONS: string[] = [
  'Santri Internal Kelas IX',
  'Website Pesantren',
  'Media Sosial (IG / TikTok / YouTube)',
  'Saudara / Kerabat',
  'Roadshow / Kunjungan Sekolah',
  'Survey Langsung',
  'Rekan Kerja / Teman',
  'Brosur / Spanduk',
];

export const PROMO_BENEFIT_PRESETS: string[] = [
  'Biaya Pendidikan Standar',
  'Potongan sesuai ketentuan Program Promo Awal Tahun',
  'Potongan Biaya Masuk Rp 500.000',
  'Potongan Biaya Masuk Rp 1.000.000',
  'Potongan Biaya Masuk Rp 1.500.000',
  'Potongan Biaya Masuk Rp 2.000.000',
  'Potongan 25% Dana Pembangunan / DSP',
  'Potongan 50% Dana Pembangunan / DSP',
  'Gratis Formulir / Biaya Pendaftaran',
];

export function getInfoSourceDetailHint(source: string): {
  label: string;
  placeholder: string;
} {
  switch (source) {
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
    case 'Saudara / Kerabat':
      return {
        label: 'Nama Saudara / Kerabat yang Menginfokan',
        placeholder: 'Contoh: Paman Budi / Kakak Alumni 2024',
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
