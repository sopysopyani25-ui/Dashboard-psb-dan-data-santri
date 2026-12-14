import { Timestamp } from 'firebase/firestore';
import { Gender, TargetLevel } from './psb';

export type SmpGrade = 'Kelas 7' | 'Kelas 8' | 'Kelas 9';
export type SmaGrade = 'Kelas 10' | 'Kelas 11' | 'Kelas 12';
export type GradeLevel = SmpGrade | SmaGrade;

export type SiblingFollowUpStatus =
  | 'tidak_ada'
  | 'potensial_psb'
  | 'sudah_difollow_up'
  | 'sudah_daftar';

export type SiblingGender = '' | 'L' | 'P';

export interface ActiveStudent {
  id: string;
  academicYear: string;
  nis: string;
  fullName: string;
  gender: Gender;
  unitLevel: TargetLevel;
  gradeLevel: GradeLevel;
  className: string;
  dormitoryRoom: string;
  originRegion: string;
  originSchool: string;
  originSchoolAddress: string;
  guardianName: string;
  guardianPhone: string;
  parentOccupation: string;
  siblingFollowUpStatus: SiblingFollowUpStatus;
  siblingName: string;
  siblingGender?: SiblingGender;
  siblingBirthYear?: string;
  siblingEducationLevel: string;
  siblingTargetYear: string;
  siblingNotes: string;
  sourceApplicantId?: string;
  createdBy: string;
  createdByEmail: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ActiveStudentFormInput {
  academicYear: string;
  nis: string;
  fullName: string;
  gender: Gender;
  unitLevel: TargetLevel;
  gradeLevel: GradeLevel;
  className: string;
  dormitoryRoom: string;
  originRegion: string;
  originSchool: string;
  originSchoolAddress: string;
  guardianName: string;
  guardianPhone: string;
  parentOccupation: string;
  siblingFollowUpStatus: SiblingFollowUpStatus;
  siblingName: string;
  siblingGender: SiblingGender;
  siblingBirthYear: string;
  siblingEducationLevel: string;
  siblingTargetYear: string;
  siblingNotes: string;
  sourceApplicantId?: string;
}

export interface Alumni {
  id: string;
  graduationYear: string;
  lastAcademicYear: string;
  nis: string;
  fullName: string;
  gender: Gender;
  unitLevel: TargetLevel;
  lastClassName: string;
  originRegion: string;
  guardianName: string;
  guardianPhone: string;
  nextDestination: string;
  notes: string;
  sourceStudentId: string;
  createdBy: string;
  createdByEmail: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AlumniFormInput {
  graduationYear: string;
  lastAcademicYear: string;
  nis: string;
  fullName: string;
  gender: Gender;
  unitLevel: TargetLevel;
  lastClassName: string;
  originRegion: string;
  guardianName: string;
  guardianPhone: string;
  nextDestination: string;
  notes: string;
  sourceStudentId: string;
}

export const SMP_GRADES: SmpGrade[] = ['Kelas 7', 'Kelas 8', 'Kelas 9'];
export const SMA_GRADES: SmaGrade[] = ['Kelas 10', 'Kelas 11', 'Kelas 12'];
export const ALL_GRADES: GradeLevel[] = [...SMP_GRADES, ...SMA_GRADES];

export const PARENT_OCCUPATION_OPTIONS: string[] = [
  'Guru / Dosen / Tenaga Pendidik',
  'PNS / ASN / TNI / Polri',
  'Wirausaha / Pedagang',
  'Karyawan Swasta',
  'Dokter / Tenaga Kesehatan',
  'Petani / Pekebun / Peternak',
  'Profesional / Lainnya',
];

export const SIBLING_FOLLOWUP_LABELS: Record<SiblingFollowUpStatus, string> = {
  tidak_ada: 'Tidak Ada / Belum Terdata',
  potensial_psb: 'Perlu Follow Up PSB',
  sudah_difollow_up: 'Sudah Difollow Up',
  sudah_daftar: 'Sudah Daftar PSB',
};

export const SIBLING_EDUCATION_OPTIONS: string[] = [
  'TK / PAUD',
  'SD / MI Kelas 1–4',
  'SD / MI Kelas 5',
  'SD / MI Kelas 6',
  'SMP / MTs Kelas 7–8',
  'SMP / MTs Kelas 9',
];

export interface SiblingPsbProjection {
  birthYear: number;
  smpStartYear: number;
  smaStartYear: number;
  smpTargetTa: string;
  smaTargetTa: string;
  smpBadgeLabel: string;
  smaBadgeLabel: string;
  isBelowSmpAge: boolean;
  estimatedSdGradeLabel: string | null;
  defaultTargetYear: string;
}

export function normalizeSiblingGender(value: unknown): SiblingGender {
  if (value === 'L' || value === 'Putra') return 'L';
  if (value === 'P' || value === 'Putri') return 'P';
  return '';
}

export function formatSiblingGenderLabel(value?: SiblingGender | string): string {
  if (value === 'L' || value === 'Putra') return 'Laki-laki (L)';
  if (value === 'P' || value === 'Putri') return 'Perempuan (P)';
  return '';
}

export function estimateSiblingPsbProjection(
  birthYearInput: string | number | undefined | null,
  referenceDate = new Date()
): SiblingPsbProjection | null {
  const cleaned = String(birthYearInput ?? '').trim();
  if (!/^\d{4}$/.test(cleaned)) return null;
  const birthYear = Number(cleaned);
  if (!Number.isFinite(birthYear) || birthYear < 1990 || birthYear > 2050) {
    return null;
  }

  const smpStartYear = birthYear + 12;
  const smaStartYear = birthYear + 15;
  const smpTargetTa = `${smpStartYear}/${smpStartYear + 1}`;
  const smaTargetTa = `${smaStartYear}/${smaStartYear + 1}`;

  // Tahun ajaran berjalan dimulai Juli (bulan indeks >= 6):
  // Misal Des 2026 -> tahun ajaran berjalan 2026/2027, penerimaan PSB berikutnya 2027/2028
  const currentYear = referenceDate.getFullYear();
  const currentAcademicStart =
    referenceDate.getMonth() >= 6 ? currentYear : currentYear - 1;
  const nextPsbStartYear = currentAcademicStart + 1;

  const isBelowSmpAge = smpStartYear > currentAcademicStart;
  const estimatedSdGrade = 7 - (smpStartYear - nextPsbStartYear);

  let estimatedSdGradeLabel: string | null = null;
  if (isBelowSmpAge) {
    if (estimatedSdGrade >= 1 && estimatedSdGrade <= 6) {
      estimatedSdGradeLabel = `Perkiraan saat ini: Kelas ${estimatedSdGrade} SD`;
    } else if (estimatedSdGrade >= -1 && estimatedSdGrade <= 0) {
      estimatedSdGradeLabel = 'Perkiraan saat ini: TK / PAUD';
    } else if (estimatedSdGrade < -1) {
      estimatedSdGradeLabel = 'Perkiraan saat ini: Pra-Sekolah / Balita';
    }
  }

  const defaultTargetYear =
    smpStartYear >= nextPsbStartYear ? smpTargetTa : smaTargetTa;

  return {
    birthYear,
    smpStartYear,
    smaStartYear,
    smpTargetTa,
    smaTargetTa,
    smpBadgeLabel: `Siap PSB SMP: TA ${smpTargetTa}`,
    smaBadgeLabel: `Siap PSB SMA: TA ${smaTargetTa}`,
    isBelowSmpAge,
    estimatedSdGradeLabel,
    defaultTargetYear,
  };
}

export type SantriActiveTab = 'overview' | 'smp' | 'sma' | 'all';
export type AlumniActiveTab = 'all' | 'sma' | 'smp';
