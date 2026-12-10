import { Timestamp } from 'firebase/firestore';
import { Gender, TargetLevel } from './psb';

export type SmpGrade = 'Kelas 7' | 'Kelas 8' | 'Kelas 9';
export type SmaGrade = 'Kelas 10' | 'Kelas 11' | 'Kelas 12';
export type GradeLevel = SmpGrade | SmaGrade;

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

export type SantriActiveTab = 'overview' | 'smp' | 'sma' | 'all';
