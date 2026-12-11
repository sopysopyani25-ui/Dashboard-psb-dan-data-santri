import { ActiveStudentFormInput, GradeLevel, SMP_GRADES } from '../types/santri';
import { TargetLevel } from '../types/psb';
import { sanitizeAcademicYear, sanitizePhone } from './validation';

function clamp(str: string, max: number): string {
  return str.trim().slice(0, max);
}

export function sanitizeNis(nis: string): string {
  const cleaned = nis.toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (cleaned.length >= 3) return cleaned.slice(0, 32);
  return `UQ-${Date.now().toString().slice(-6)}`;
}

export function normalizeGradeForUnit(
  unitLevel: TargetLevel,
  gradeLevel: GradeLevel
): GradeLevel {
  const isSmpGrade = (SMP_GRADES as string[]).includes(gradeLevel);
  if (unitLevel === 'SMP IT' && !isSmpGrade) return 'Kelas 7';
  if (unitLevel === 'SMA IT' && isSmpGrade) return 'Kelas 10';
  return gradeLevel;
}

export function validateActiveStudentInput(
  input: ActiveStudentFormInput
): string | null {
  if (!/^\d{4}\/\d{4}$/.test((input.academicYear || '').trim())) {
    return 'Format Tahun Ajaran harus YYYY/YYYY (contoh: 2026/2027).';
  }
  if (sanitizeNis(input.nis).length < 3) {
    return 'Nomor Induk Santri (NIS) minimal 3 karakter.';
  }
  if (input.fullName.trim().length < 2) {
    return 'Nama lengkap santri minimal 2 karakter.';
  }
  if (input.className.trim().length < 1) {
    return 'Nama kelas wajib diisi (contoh: 7A Ikhwan).';
  }
  if (input.originRegion.trim().length < 2) {
    return 'Daerah asal santri wajib diisi.';
  }
  if (input.originSchool.trim().length < 2) {
    return 'Nama sekolah asal wajib diisi.';
  }
  if (input.guardianName.trim().length < 2) {
    return 'Nama wali santri wajib diisi.';
  }
  if (sanitizePhone(input.guardianPhone).length < 6) {
    return 'Nomor WhatsApp wali minimal 6 digit.';
  }
  if (input.parentOccupation.trim().length < 2) {
    return 'Profesi / pekerjaan orang tua wajib diisi.';
  }
  if (
    input.siblingFollowUpStatus !== 'tidak_ada' &&
    input.siblingName.trim().length < 2
  ) {
    return 'Nama saudara kandung minimal 2 karakter jika didata untuk follow up PSB.';
  }
  return null;
}

export function sanitizeActiveStudentPayload(
  input: ActiveStudentFormInput
): ActiveStudentFormInput {
  const hasSibling = input.siblingFollowUpStatus !== 'tidak_ada';
  return {
    academicYear: sanitizeAcademicYear(input.academicYear),
    nis: sanitizeNis(input.nis),
    fullName: clamp(input.fullName, 120),
    gender: input.gender,
    unitLevel: input.unitLevel,
    gradeLevel: normalizeGradeForUnit(input.unitLevel, input.gradeLevel),
    className: clamp(input.className, 40),
    dormitoryRoom: clamp(input.dormitoryRoom, 80),
    originRegion: clamp(input.originRegion, 80),
    originSchool: clamp(input.originSchool, 120),
    originSchoolAddress: clamp(input.originSchoolAddress, 250),
    guardianName: clamp(input.guardianName, 120),
    guardianPhone: sanitizePhone(input.guardianPhone),
    parentOccupation: clamp(input.parentOccupation, 80),
    siblingFollowUpStatus: input.siblingFollowUpStatus || 'tidak_ada',
    siblingName: hasSibling ? clamp(input.siblingName, 120) : '',
    siblingEducationLevel: hasSibling
      ? clamp(input.siblingEducationLevel, 80)
      : '',
    siblingTargetYear: hasSibling ? clamp(input.siblingTargetYear, 20) : '',
    siblingNotes: hasSibling ? clamp(input.siblingNotes, 300) : '',
  };
}
