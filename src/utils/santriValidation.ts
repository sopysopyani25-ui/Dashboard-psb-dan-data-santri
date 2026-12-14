import {
  ActiveStudentFormInput,
  AlumniFormInput,
  estimateSiblingPsbProjection,
  GradeLevel,
  normalizeSiblingGender,
  SMP_GRADES,
} from '../types/santri';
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
  if (input.siblingFollowUpStatus !== 'tidak_ada') {
    if (input.siblingName.trim().length < 2) {
      return 'Nama saudara kandung minimal 2 karakter jika didata untuk follow up PSB.';
    }
    const birthYearClean = (input.siblingBirthYear || '').trim();
    const maxYear = new Date().getFullYear() + 1;
    if (!/^\d{4}$/.test(birthYearClean)) {
      return 'Tahun lahir saudara kandung wajib diisi 4 digit angka (contoh: 2016).';
    }
    const numericYear = Number(birthYearClean);
    if (numericYear < 1995 || numericYear > maxYear) {
      return `Tahun lahir saudara kandung harus di antara 1995 sampai ${maxYear}.`;
    }
  }
  return null;
}

export function sanitizeActiveStudentPayload(
  input: ActiveStudentFormInput
): ActiveStudentFormInput {
  const hasSibling = input.siblingFollowUpStatus !== 'tidak_ada';
  const rawBirthYear = hasSibling
    ? (input.siblingBirthYear || '').replace(/\D/g, '').slice(0, 4)
    : '';
  const birthYear = /^\d{4}$/.test(rawBirthYear) ? rawBirthYear : '';
  const projection = birthYear ? estimateSiblingPsbProjection(birthYear) : null;
  const resolvedTargetYear = hasSibling
    ? clamp(input.siblingTargetYear || '', 20) ||
      projection?.defaultTargetYear ||
      ''
    : '';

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
    siblingGender: hasSibling ? normalizeSiblingGender(input.siblingGender) : '',
    siblingBirthYear: birthYear,
    siblingEducationLevel: hasSibling
      ? clamp(input.siblingEducationLevel || '', 80)
      : '',
    siblingTargetYear: resolvedTargetYear,
    siblingNotes: hasSibling ? clamp(input.siblingNotes || '', 300) : '',
    sourceApplicantId: clamp(input.sourceApplicantId || '', 128),
  };
}

export function validateAlumniInput(input: AlumniFormInput): string | null {
  if (input.graduationYear.trim().length < 4) {
    return 'Tahun kelulusan wajib diisi (contoh: 2027).';
  }
  if (!/^\d{4}\/\d{4}$/.test((input.lastAcademicYear || '').trim())) {
    return 'Format Tahun Ajaran terakhir harus YYYY/YYYY (contoh: 2026/2027).';
  }
  if (sanitizeNis(input.nis).length < 3) {
    return 'NIS alumni minimal 3 karakter.';
  }
  if (input.fullName.trim().length < 2) {
    return 'Nama lengkap alumni minimal 2 karakter.';
  }
  if (input.lastClassName.trim().length < 1) {
    return 'Kelas terakhir wajib diisi (contoh: 12 IPA Akhwat).';
  }
  if (input.originRegion.trim().length < 2) {
    return 'Daerah asal wajib diisi.';
  }
  if (input.guardianName.trim().length < 2) {
    return 'Nama wali wajib diisi.';
  }
  if (sanitizePhone(input.guardianPhone).length < 6) {
    return 'Nomor WhatsApp wali minimal 6 digit.';
  }
  return null;
}

export function sanitizeAlumniPayload(input: AlumniFormInput): AlumniFormInput {
  return {
    graduationYear: clamp(input.graduationYear, 9) || '2027',
    lastAcademicYear: sanitizeAcademicYear(input.lastAcademicYear),
    nis: sanitizeNis(input.nis),
    fullName: clamp(input.fullName, 120),
    gender: input.gender,
    unitLevel: input.unitLevel,
    lastClassName: clamp(input.lastClassName, 40),
    originRegion: clamp(input.originRegion, 80),
    guardianName: clamp(input.guardianName, 120),
    guardianPhone: sanitizePhone(input.guardianPhone),
    nextDestination: clamp(input.nextDestination || '', 150),
    notes: clamp(input.notes || '', 300),
    sourceStudentId: clamp(input.sourceStudentId || '', 128),
  };
}
