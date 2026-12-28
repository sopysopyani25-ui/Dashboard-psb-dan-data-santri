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

export const LEGACY_UNFILLED_OCCUPATION = 'Belum Diisi (Impor PSB)';

export function cleanParentOccupation(raw?: string | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed.toLowerCase() === LEGACY_UNFILLED_OCCUPATION.toLowerCase()) {
    return '';
  }
  return trimmed;
}

export type SantriActiveTab = 'overview' | 'smp' | 'sma' | 'all' | 'analytics';
export type AlumniActiveTab = 'all' | 'sma' | 'smp';
