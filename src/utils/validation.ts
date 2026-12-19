import {
  ApplicantFormInput,
  DEFAULT_ACADEMIC_YEAR,
  Gender,
  LeadFormInput,
  normalizeEnrollmentType,
  normalizePaymentStatus,
  normalizePromoName,
  normalizeRegistrationFee,
  normalizeTargetGrade,
  normalizeYoungerSiblings,
  OriginSchoolLevel,
  PAYMENT_STATUS_OPTIONS,
  RegistrationStatus,
  RegistrationTrack,
  TRANSFER_GRADE_OPTIONS,
} from '../types/psb';

export function sanitizeAcademicYear(yr: string): string {
  const trimmed = (yr || '').trim();
  if (/^\d{4}\/\d{4}$/.test(trimmed)) {
    return trimmed;
  }
  return DEFAULT_ACADEMIC_YEAR;
}

function clamp(str: string, max: number): string {
  return str.trim().slice(0, max);
}

export function deriveTargetLevel(track: RegistrationTrack): 'SMP IT' | 'SMA IT' {
  return track === 'eksternal_smp' ? 'SMP IT' : 'SMA IT';
}

export function normalizeOriginSchoolLevel(
  level: unknown,
  track: RegistrationTrack
): OriginSchoolLevel {
  if (track === 'internal_sma') return 'SMP IT (Internal)';
  if (
    level === 'SD / MI' ||
    level === 'SMP IT (Internal)' ||
    level === 'SMP / MTs (Eksternal)' ||
    level === 'SMA / MA (Eksternal)' ||
    level === 'PKBM / Lainnya'
  ) {
    return level;
  }
  return track === 'eksternal_smp' ? 'SD / MI' : 'SMP / MTs (Eksternal)';
}

function normalizeGender(gender: unknown): Gender {
  return gender === 'Putri' ? 'Putri' : 'Putra';
}

function normalizeRegistrationStatus(
  status: unknown,
  track: RegistrationTrack
): RegistrationStatus {
  const valid: RegistrationStatus[] = [
    'mendaftar',
    'ragu',
    'tes_seleksi',
    'diterima',
    'mengundurkan_diri',
  ];
  const base: RegistrationStatus = valid.includes(status as RegistrationStatus)
    ? (status as RegistrationStatus)
    : 'mendaftar';
  if (track === 'internal_sma' && base === 'tes_seleksi') {
    return 'mendaftar';
  }
  return base;
}

export function sanitizeRegistrationCode(code: string): string {
  const cleaned = code.toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (cleaned.length >= 3) {
    return cleaned.slice(0, 32);
  }
  return `PSB-${Date.now().toString().slice(-6)}`;
}

export function sanitizePhone(phone: string): string {
  const cleaned = phone
    .replace(/\s+/g, ' ')
    .replace(/[^0-9+\- ()]/g, '')
    .trim();
  return cleaned.slice(0, 25);
}

export function validateApplicantInput(input: ApplicantFormInput): string | null {
  if (!/^\d{4}\/\d{4}$/.test((input.academicYear || '').trim())) {
    return 'Format Tahun Ajaran harus YYYY/YYYY (contoh: 2026/2027).';
  }
  const code = sanitizeRegistrationCode(input.registrationCode);
  if (!/^[A-Z0-9-]+$/.test(code) || code.length < 3) {
    return 'Kode pendaftaran minimal 3 karakter (huruf kapital, angka, atau tanda hubung).';
  }
  if (input.fullName.trim().length < 2) {
    return 'Nama lengkap calon santri minimal 2 karakter.';
  }
  if (input.domicileCity.trim().length < 2 || input.domicileProvince.trim().length < 2) {
    return 'Kota/Kabupaten dan Provinsi domisili wajib diisi.';
  }
  if (input.originSchoolName.trim().length < 2) {
    return 'Nama sekolah asal wajib diisi.';
  }
  if (
    input.track !== 'internal_sma' &&
    input.enrollmentType === 'pindahan'
  ) {
    const level = deriveTargetLevel(input.track);
    const allowedGrades = TRANSFER_GRADE_OPTIONS[level];
    if (!input.targetGrade || !allowedGrades.includes(input.targetGrade)) {
      return `Kelas tujuan pindahan untuk ${level} wajib dipilih (${allowedGrades.join(' atau ')}).`;
    }
  }
  if (input.infoSource.trim().length < 2) {
    return 'Sumber informasi pesantren wajib diisi minimal 2 karakter.';
  }
  if (input.parentName.trim().length < 2) {
    return 'Nama orang tua / wali santri wajib diisi.';
  }
  const phone = sanitizePhone(input.parentPhone);
  if (phone.length < 6) {
    return 'Nomor WhatsApp / telepon wali minimal 6 digit.';
  }
  if (
    (input.status === 'ragu' || input.status === 'mengundurkan_diri') &&
    input.statusReason.trim().length < 3
  ) {
    return input.status === 'ragu'
      ? 'Alasan ragu-ragu wajib diisi minimal 3 karakter.'
      : 'Alasan mengundurkan diri wajib diisi minimal 3 karakter.';
  }
  const regDate = (input.registrationDate || '').trim();
  if (regDate !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(regDate)) {
    return 'Format Tanggal Pendaftaran harus YYYY-MM-DD.';
  }
  if (!PAYMENT_STATUS_OPTIONS.includes(input.paymentStatus)) {
    return 'Status Pembayaran tidak valid.';
  }
  if (
    typeof input.registrationFeeAmount !== 'number' ||
    !Number.isFinite(input.registrationFeeAmount) ||
    input.registrationFeeAmount < 0 ||
    input.registrationFeeAmount > 100000000
  ) {
    return 'Nominal Biaya Pendaftaran harus berupa angka 0 s.d. 100.000.000.';
  }
  if (
    input.hasNoYoungerSibling !== true &&
    Array.isArray(input.youngerSiblings)
  ) {
    for (let idx = 0; idx < input.youngerSiblings.length; idx += 1) {
      const sib = input.youngerSiblings[idx];
      if (
        !sib ||
        !(
          (sib.name || '').trim().length > 0 ||
          (sib.birthYear || '').trim().length > 0 ||
          (sib.notes || '').trim().length > 0 ||
          sib.gender
        )
      ) {
        continue;
      }
      if ((sib.name || '').trim().length < 2) {
        return `Nama lengkap adik kandung #${idx + 1} minimal 2 karakter.`;
      }
      const yrRaw = (sib.birthYear || '').trim();
      const yrNum = Number(yrRaw);
      if (
        !/^\d{4}$/.test(yrRaw) ||
        !Number.isFinite(yrNum) ||
        yrNum < 1990 ||
        yrNum > 2050
      ) {
        return `Tahun lahir adik kandung #${idx + 1} harus 4 digit angka yang valid (contoh: 2016).`;
      }
    }
  }
  return null;
}

export function sanitizeApplicantPayload(input: ApplicantFormInput): ApplicantFormInput {
  const targetLevel = deriveTargetLevel(input.track);
  const enrollmentType = normalizeEnrollmentType(
    input.enrollmentType,
    input.track
  );
  const targetGrade = normalizeTargetGrade(
    input.targetGrade,
    input.track,
    enrollmentType
  );
  const safeStatus = normalizeRegistrationStatus(input.status, input.track);
  return {
    academicYear: sanitizeAcademicYear(input.academicYear),
    registrationCode: sanitizeRegistrationCode(input.registrationCode),
    fullName: clamp(input.fullName, 120),
    gender: normalizeGender(input.gender),
    track: input.track,
    targetLevel,
    enrollmentType,
    targetGrade,
    originClass: input.track === 'internal_sma' ? clamp(input.originClass || 'Kelas 9', 40) : clamp(input.originClass || '-', 40),
    domicileCity: clamp(input.domicileCity, 80),
    domicileProvince: clamp(input.domicileProvince, 80),
    domicileAddress: clamp(input.domicileAddress, 250),
    originSchoolLevel: normalizeOriginSchoolLevel(
      input.originSchoolLevel,
      input.track
    ),
    originSchoolName: clamp(input.originSchoolName, 120),
    promoName: (() => {
      const normalized = clamp(normalizePromoName(input.promoName), 100);
      return normalized.length >= 2 ? normalized : 'Reguler / Tanpa Promo';
    })(),
    promoBenefit: clamp(
      (input.promoBenefit || '').replace(/[\r\n]+/g, ' ').replace(/\s{2,}/g, ' '),
      150
    ),
    infoSource: (() => {
      const clean = clamp(input.infoSource || '', 80);
      return clean.length >= 2 ? clean : 'Lainnya';
    })(),
    infoSourceDetail: clamp(input.infoSourceDetail || '', 150),
    parentName: clamp(input.parentName, 120),
    parentPhone: sanitizePhone(input.parentPhone),
    status: safeStatus,
    statusCategoryReason:
      safeStatus === 'ragu' || safeStatus === 'mengundurkan_diri'
        ? clamp(input.statusCategoryReason, 100)
        : '',
    statusReason:
      safeStatus === 'ragu' || safeStatus === 'mengundurkan_diri'
        ? clamp(input.statusReason, 500)
        : '',
    selectionSchedule:
      input.track === 'internal_sma' ? '' : clamp(input.selectionSchedule, 80),
    paymentStatus: normalizePaymentStatus(input.paymentStatus),
    registrationFeeAmount:
      input.track === 'internal_sma'
        ? 0
        : normalizeRegistrationFee(input.registrationFeeAmount),
    hasNoYoungerSibling: input.hasNoYoungerSibling === true,
    youngerSiblings:
      input.hasNoYoungerSibling === true
        ? []
        : normalizeYoungerSiblings(input.youngerSiblings).filter(
            (s) => s.name.length >= 2 && /^\d{4}$/.test(s.birthYear)
          ),
    followUpNotes: clamp(input.followUpNotes, 500),
    linkedLeadId: clamp(input.linkedLeadId, 128),
    skipAutoLeadSync: Boolean(input.skipAutoLeadSync),
    registrationDate: /^\d{4}-\d{2}-\d{2}$/.test(
      (input.registrationDate || '').trim()
    )
      ? (input.registrationDate || '').trim()
      : new Date().toISOString().slice(0, 10),
  };
}

export function normalizeLeadFollowUpStatus(
  status: string | undefined | null
): LeadFormInput['followUpStatus'] {
  if (
    status === 'berminat' ||
    status === 'dikonversi' ||
    status === 'tidak_lanjut'
  ) {
    return status;
  }
  return 'sudah_diinfo';
}

export function validateLeadInput(input: LeadFormInput): string | null {
  if (
    input.academicYear.trim() &&
    !/^\d{4}\/\d{4}$/.test(input.academicYear.trim())
  ) {
    return 'Format Tahun Ajaran harus YYYY/YYYY (contoh: 2026/2027).';
  }
  if (input.contactName.trim().length < 2) {
    return 'Nama kontak wali santri minimal 2 karakter.';
  }
  if (sanitizePhone(input.phone).length < 6) {
    return 'Nomor WhatsApp / telepon kontak minimal 6 digit.';
  }
  const normalizedStatus = normalizeLeadFollowUpStatus(input.followUpStatus);
  const nextDate = (input.nextFollowUpDate || '').trim();
  if (
    normalizedStatus !== 'dikonversi' &&
    normalizedStatus !== 'tidak_lanjut' &&
    nextDate !== '' &&
    !/^\d{4}-\d{2}-\d{2}$/.test(nextDate)
  ) {
    return 'Format Jadwal Follow-up Berikutnya tidak valid.';
  }
  return null;
}

export function sanitizeLeadPayload(input: LeadFormInput): LeadFormInput {
  const targetLevel = deriveTargetLevel(input.track);
  const normalizedStatus = normalizeLeadFollowUpStatus(input.followUpStatus);
  const rawDate = (input.nextFollowUpDate || '').trim();
  const isTerminal =
    normalizedStatus === 'dikonversi' || normalizedStatus === 'tidak_lanjut';

  const rawInputDate = (input.leadInputDate || '').trim();

  return {
    academicYear: sanitizeAcademicYear(input.academicYear),
    contactName: clamp(input.contactName, 120),
    phone: sanitizePhone(input.phone),
    leadCategory: input.leadCategory,
    childName: clamp(input.childName, 120),
    childGender: input.childGender,
    targetLevel,
    track: input.track,
    domicileCity: clamp(input.domicileCity, 80),
    originSchoolName: clamp(input.originSchoolName, 120),
    infoSource: clamp(input.infoSource, 80),
    infoSourceDetail: clamp(input.infoSourceDetail || '', 150),
    promoInterest: clamp(normalizePromoName(input.promoInterest), 100),
    existingSantriRef:
      input.leadCategory === 'wali_santri_mendaftar_kembali'
        ? clamp(input.existingSantriRef, 120)
        : '',
    inquirySummary: clamp(input.inquirySummary, 500),
    followUpStatus: normalizedStatus,
    nextFollowUpDate:
      !isTerminal && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '',
    convertedApplicantId: clamp(input.convertedApplicantId, 128),
    isAutoFromRegistration: Boolean(input.isAutoFromRegistration),
    leadInputDate: /^\d{4}-\d{2}-\d{2}$/.test(rawInputDate)
      ? rawInputDate
      : '',
  };
}
