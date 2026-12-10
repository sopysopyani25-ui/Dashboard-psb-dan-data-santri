import { Timestamp } from 'firebase/firestore';
import { Gender, TargetLevel } from './psb';

export type SmpGrade = 'Kelas 7' | 'Kelas 8' | 'Kelas 9';
export type SmaGrade = 'Kelas 10' | 'Kelas 11' | 'Kelas 12';
export type GradeLevel = SmpGrade | SmaGrade;

export type StudentStatus = 'aktif' | 'cuti_izin' | 'mutasi_keluar' | 'lulus';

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
  guardianName: string;
  guardianPhone: string;
  programTrack: string;
  studentStatus: StudentStatus;
  notes: string;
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
  guardianName: string;
  guardianPhone: string;
  programTrack: string;
  studentStatus: StudentStatus;
  notes: string;
}

export const SMP_GRADES: SmpGrade[] = ['Kelas 7', 'Kelas 8', 'Kelas 9'];
export const SMA_GRADES: SmaGrade[] = ['Kelas 10', 'Kelas 11', 'Kelas 12'];
export const ALL_GRADES: GradeLevel[] = [...SMP_GRADES, ...SMA_GRADES];

export const STUDENT_STATUS_LABELS: Record<StudentStatus, string> = {
  aktif: 'Aktif Belajar',
  cuti_izin: 'Izin / Cuti',
  mutasi_keluar: 'Mutasi / Keluar',
  lulus: 'Lulus / Alumni',
};

export const PROGRAM_TRACK_OPTIONS: string[] = [
  'Reguler Boarding',
  'Tahfidz Takhasus',
  'Sains & Riset',
  'Bahasa Arab & Inggris',
];

export type SantriActiveTab = 'overview' | 'smp' | 'sma' | 'all';
