import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Trash2, Users, X } from 'lucide-react';
import { formatFirestoreErrorForUi } from '../firebase';
import {
  Applicant,
  ApplicantFormInput,
  DEFAULT_ACADEMIC_YEAR,
  DEFAULT_PAYMENT_STATUS,
  DEFAULT_PROMO_BENEFIT,
  DEFAULT_REGISTRATION_FEE,
  DOUBT_REASON_CATEGORIES,
  ENROLLMENT_TYPE_LABELS,
  EnrollmentType,
  estimateSiblingPsbYears,
  estimateSiblingPsbYearsFromGrade,
  formatRupiah,
  Gender,
  getCurrentActiveAcademicYearInfo,
  getDefaultPromoBenefitForName,
  getInfoSourceDetailHint,
  getSiblingKkCheckSummary,
  INFO_SOURCE_OPTIONS,
  INITIAL_PAYMENT_STATUS_OPTIONS,
  isAnakKaryawanPromoName,
  isLegacyPromoBenefit,
  isStandardPromoBenefitPreset,
  normalizeEnrollmentType,
  normalizeInfoSourceOption,
  normalizePaymentStatus,
  normalizePromoName,
  normalizeRegistrationFee,
  normalizeSiblingGradeValue,
  normalizeTargetGrade,
  normalizeYoungerSiblings,
  OriginSchoolLevel,
  PAYMENT_STATUS_LABELS,
  PaymentStatus,
  PROMO_BENEFIT_PRESETS,
  PROMO_INTERNAL_BENEFIT,
  PROMO_INTERNAL_NAME,
  PROMO_KELUARGA_JAUH_BENEFIT,
  PROMO_KELUARGA_JAUH_NAME,
  PROMO_OPTIONS,
  RegistrationStatus,
  RegistrationTrack,
  shouldMigrateKeluargaJauhPromoTo70,
  SIBLING_GRADE_OPTIONS,
  SIBLING_INFO_SOURCE,
  STATUS_LABELS,
  TargetGrade,
  TRANSFER_GRADE_OPTIONS,
  WITHDRAWAL_REASON_CATEGORIES,
  YoungerSiblingEntry,
} from '../types/psb';
import {
  deriveTargetLevel,
  normalizeOriginSchoolLevel,
  validateApplicantInput,
} from '../utils/validation';

interface ApplicantFormModalProps {
  open: boolean;
  editingApplicant: Applicant | null;
  initialValues?: Partial<ApplicantFormInput>;
  recentApplicants?: Applicant[];
  availableYears: string[];
  defaultAcademicYear: string;
  onClose: () => void;
  onSubmit: (
    data: ApplicantFormInput,
    options?: { syncToLeads?: boolean }
  ) => Promise<void>;
}

const PROMO_BENEFIT_CACHE_KEY = 'psb_last_promo_benefit_v1';

function normalizeSingleLineBenefit(value: string | undefined | null): string {
  return (value || '').replace(/[\r\n]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

interface PromoBenefitMemory {
  lastOverall: string;
  byPromo: Record<string, string>;
  history: string[];
}

function readPromoBenefitStorage(): PromoBenefitMemory {
  try {
    const raw = localStorage.getItem(PROMO_BENEFIT_CACHE_KEY);
    if (!raw) {
      return { lastOverall: '', byPromo: {}, history: [] };
    }
    const parsed = JSON.parse(raw) as Partial<PromoBenefitMemory>;
    const rawLast =
      typeof parsed.lastOverall === 'string' ? parsed.lastOverall.trim() : '';
    const lastOverall = isLegacyPromoBenefit(rawLast) ? '' : rawLast;
    const byPromo: Record<string, string> = {};
    if (parsed.byPromo && typeof parsed.byPromo === 'object') {
      for (const [k, v] of Object.entries(parsed.byPromo)) {
        const normalizedKey = normalizePromoName(k) || k;
        if (typeof v === 'string' && !isLegacyPromoBenefit(v)) {
          byPromo[normalizedKey] = shouldMigrateKeluargaJauhPromoTo70(
            normalizedKey,
            v
          )
            ? PROMO_KELUARGA_JAUH_BENEFIT
            : v.trim();
        } else if (
          normalizedKey.trim().toLowerCase() ===
          PROMO_KELUARGA_JAUH_NAME.toLowerCase()
        ) {
          byPromo[normalizedKey] = PROMO_KELUARGA_JAUH_BENEFIT;
        }
      }
    }
    const history = Array.isArray(parsed.history)
      ? parsed.history
          .filter(
            (v): v is string =>
              typeof v === 'string' &&
              v.trim().length > 0 &&
              !isLegacyPromoBenefit(v)
          )
          .map((v) => v.trim())
      : [];
    return {
      lastOverall,
      byPromo,
      history,
    };
  } catch {
    return { lastOverall: '', byPromo: {}, history: [] };
  }
}

function savePromoBenefitStorage(promoName: string, promoBenefit: string) {
  const cleanBenefit = normalizeSingleLineBenefit(promoBenefit);
  if (!cleanBenefit) return;
  try {
    const prev = readPromoBenefitStorage();
    const nextHistory = [
      cleanBenefit,
      ...prev.history.filter((item) => item !== cleanBenefit),
    ].slice(0, 12);
    const nextByPromo = { ...prev.byPromo };
    if (promoName.trim()) {
      nextByPromo[promoName.trim()] = cleanBenefit;
    }
    localStorage.setItem(
      PROMO_BENEFIT_CACHE_KEY,
      JSON.stringify({
        lastOverall: cleanBenefit,
        byPromo: nextByPromo,
        history: nextHistory,
      } satisfies PromoBenefitMemory)
    );
  } catch {
    // Ignore storage errors silently
  }
}

function getTimestampMillis(item: Applicant): number {
  if (item.updatedAt && typeof item.updatedAt.toMillis === 'function') {
    return item.updatedAt.toMillis();
  }
  if (item.createdAt && typeof item.createdAt.toMillis === 'function') {
    return item.createdAt.toMillis();
  }
  return 0;
}

function computePromoBenefitMemory(recentApplicants: Applicant[]): PromoBenefitMemory {
  const stored = readPromoBenefitStorage();
  const sorted = [...recentApplicants].sort(
    (a, b) => getTimestampMillis(b) - getTimestampMillis(a)
  );

  const byPromo: Record<string, string> = {};
  const historySet = new Set<string>();
  const orderedHistory: string[] = [];

  const pushUnique = (val: string) => {
    const trimmed = (val || '').trim();
    if (!trimmed || isLegacyPromoBenefit(trimmed) || historySet.has(trimmed)) {
      return;
    }
    historySet.add(trimmed);
    orderedHistory.push(trimmed);
  };

  if (stored.lastOverall) {
    pushUnique(stored.lastOverall);
  }

  for (const app of sorted) {
    const rawBenefit = normalizeSingleLineBenefit(app.promoBenefit);
    const promo = normalizePromoName(app.promoName);
    const benefit = shouldMigrateKeluargaJauhPromoTo70(promo, rawBenefit)
      ? PROMO_KELUARGA_JAUH_BENEFIT
      : rawBenefit;
    if (benefit && !isLegacyPromoBenefit(benefit)) {
      pushUnique(benefit);
      if (promo && !byPromo[promo]) {
        byPromo[promo] = benefit;
      }
    }
  }

  for (const [promo, rawBenefit] of Object.entries(stored.byPromo)) {
    const normalizedPromo = normalizePromoName(promo) || promo;
    const benefit = shouldMigrateKeluargaJauhPromoTo70(
      normalizedPromo,
      rawBenefit
    )
      ? PROMO_KELUARGA_JAUH_BENEFIT
      : rawBenefit;
    if (benefit && !isLegacyPromoBenefit(benefit) && !byPromo[normalizedPromo]) {
      byPromo[normalizedPromo] = benefit;
    }
  }

  for (const item of stored.history) {
    pushUnique(item);
  }

  const latestFromData =
    sorted
      .find(
        (a) =>
          (a.promoBenefit || '').trim().length > 0 &&
          !isLegacyPromoBenefit(a.promoBenefit)
      )
      ?.promoBenefit?.trim() || '';

  return {
    lastOverall: stored.lastOverall || latestFromData,
    byPromo,
    history: orderedHistory.slice(0, 12),
  };
}

function getTrackCodePrefix(track: RegistrationTrack): string {
  if (track === 'internal_sma') return 'PSB-INT';
  if (track === 'eksternal_smp') return 'PSB-SMP';
  return 'PSB-SMA';
}

function generateNextRegistrationCode(
  track: RegistrationTrack,
  academicYear: string,
  applicants: Applicant[]
): string {
  const isInternal = track === 'internal_sma';
  const prefix = getTrackCodePrefix(track);
  const cleanYear = (academicYear || DEFAULT_ACADEMIC_YEAR).trim();
  const usedCodes = new Set<string>();
  let maxNumber = 0;

  for (const app of applicants) {
    const appYear = (app.academicYear || DEFAULT_ACADEMIC_YEAR).trim();
    if (appYear !== cleanYear) continue;
    const appCode = (app.registrationCode || '').trim().toUpperCase();
    if (appCode) {
      usedCodes.add(appCode);
    }
    if (isInternal) {
      // Jalur Internal tetap terpisah: cari nomor urut tertinggi PSB-INT-XXXX
      const match = appCode.match(/^PSB-INT-(\d+)$/i);
      if (match) {
        const parsed = Number.parseInt(match[1], 10);
        if (Number.isFinite(parsed) && parsed > maxNumber) {
          maxNumber = parsed;
        }
      }
    } else {
      // Nomor Urut Gabungan Eksternal SMP & SMA: cari nomor urut tertinggi dari PSB-SMP, PSB-SMA, dan legacy PSB-EKS
      const match = appCode.match(/^PSB-(?:SMP|SMA|EKS)-(\d+)$/i);
      if (match) {
        const parsed = Number.parseInt(match[1], 10);
        if (Number.isFinite(parsed) && parsed > maxNumber) {
          maxNumber = parsed;
        }
      }
    }
  }

  let nextNumber = maxNumber + 1;
  let candidate = `${prefix}-${String(nextNumber).padStart(4, '0')}`;
  while (usedCodes.has(candidate)) {
    nextNumber += 1;
    candidate = `${prefix}-${String(nextNumber).padStart(4, '0')}`;
  }
  return candidate;
}

function buildDefaultForm(
  editing: Applicant | null,
  defaultAcademicYear: string,
  memory: PromoBenefitMemory,
  recentApplicants: Applicant[],
  initial?: Partial<ApplicantFormInput>
): ApplicantFormInput {
  if (editing) {
    const editingEnrollmentType = normalizeEnrollmentType(
      editing.enrollmentType,
      editing.track
    );
    const editingTargetGrade = normalizeTargetGrade(
      editing.targetGrade,
      editing.track,
      editingEnrollmentType
    );
    return {
      academicYear: editing.academicYear || DEFAULT_ACADEMIC_YEAR,
      registrationCode: editing.registrationCode,
      fullName: editing.fullName,
      gender: editing.gender === 'Putri' ? 'Putri' : 'Putra',
      track: editing.track,
      targetLevel: editing.targetLevel,
      enrollmentType: editingEnrollmentType,
      targetGrade: editingTargetGrade,
      originClass: editing.originClass,
      domicileCity: editing.domicileCity,
      domicileProvince: editing.domicileProvince,
      domicileAddress: editing.domicileAddress,
      originSchoolLevel: normalizeOriginSchoolLevel(
        editing.originSchoolLevel,
        editing.track
      ),
      originSchoolName: editing.originSchoolName,
      promoName: normalizePromoName(editing.promoName) || 'Reguler / Tanpa Promo',
      promoBenefit: shouldMigrateKeluargaJauhPromoTo70(
        editing.promoName,
        editing.promoBenefit
      )
        ? PROMO_KELUARGA_JAUH_BENEFIT
        : isLegacyPromoBenefit(editing.promoBenefit)
          ? DEFAULT_PROMO_BENEFIT
          : normalizeSingleLineBenefit(editing.promoBenefit),
      infoSource: normalizeInfoSourceOption(editing.infoSource),
      infoSourceDetail: editing.infoSourceDetail || '',
      parentName: editing.parentName,
      parentPhone: editing.parentPhone,
      status: editing.status,
      statusCategoryReason: editing.statusCategoryReason,
      statusReason: editing.statusReason,
      selectionSchedule: editing.selectionSchedule,
      paymentStatus: normalizePaymentStatus(editing.paymentStatus),
      registrationFeeAmount:
        editing.track === 'internal_sma'
          ? 0
          : normalizeRegistrationFee(editing.registrationFeeAmount),
      followUpNotes: editing.followUpNotes,
      linkedLeadId: editing.linkedLeadId,
      registrationDate:
        editing.registrationDate ||
        (editing.createdAt
          ? editing.createdAt.toDate().toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10)),
      hasNoYoungerSibling: Boolean(editing.hasNoYoungerSibling),
      youngerSiblings: normalizeYoungerSiblings(editing.youngerSiblings),
    };
  }

  const track: RegistrationTrack = initial?.track || 'internal_sma';
  const targetLevel = deriveTargetLevel(track);
  const targetAcademicYear = initial?.academicYear || defaultAcademicYear;
  const autoCode = generateNextRegistrationCode(
    track,
    targetAcademicYear,
    recentApplicants
  );
  const initialPromo =
    normalizePromoName(initial?.promoName) ||
    (track === 'internal_sma' ? PROMO_INTERNAL_NAME : 'Reguler / Tanpa Promo');
  const initialCleanBenefit =
    initial?.promoBenefit && !isLegacyPromoBenefit(initial.promoBenefit)
      ? shouldMigrateKeluargaJauhPromoTo70(initialPromo, initial.promoBenefit)
        ? PROMO_KELUARGA_JAUH_BENEFIT
        : normalizeSingleLineBenefit(initial.promoBenefit)
      : '';
  const matchedInitialDefault = getDefaultPromoBenefitForName(initialPromo);
  const autoPromoBenefit =
    track === 'internal_sma'
      ? initialCleanBenefit || PROMO_INTERNAL_BENEFIT
      : initialCleanBenefit ||
        (initialPromo.trim().toLowerCase() ===
        PROMO_KELUARGA_JAUH_NAME.toLowerCase()
          ? PROMO_KELUARGA_JAUH_BENEFIT
          : memory.byPromo[initialPromo] ||
            memory.lastOverall ||
            matchedInitialDefault);

  const initialEnrollmentType = normalizeEnrollmentType(
    initial?.enrollmentType,
    track
  );
  const initialTargetGrade = normalizeTargetGrade(
    initial?.targetGrade,
    track,
    initialEnrollmentType
  );
  return {
    academicYear: targetAcademicYear,
    registrationCode: initial?.registrationCode || autoCode,
    fullName: initial?.fullName || '',
    gender: initial?.gender || 'Putra',
    track,
    targetLevel,
    enrollmentType: initialEnrollmentType,
    targetGrade: initialTargetGrade,
    originClass:
      initial?.originClass || (track === 'internal_sma' ? '9A Putra' : '-'),
    domicileCity: initial?.domicileCity || '',
    domicileProvince: initial?.domicileProvince || 'Jawa Barat',
    domicileAddress: initial?.domicileAddress || '',
    originSchoolLevel:
      initial?.originSchoolLevel ||
      (track === 'internal_sma'
        ? 'SMP IT (Internal)'
        : track === 'eksternal_smp'
          ? initialEnrollmentType === 'pindahan'
            ? 'SMP / MTs (Eksternal)'
            : 'SD / MI'
          : initialEnrollmentType === 'pindahan'
            ? 'SMA / MA (Eksternal)'
            : 'SMP / MTs (Eksternal)'),
    originSchoolName:
      initial?.originSchoolName ||
      (track === 'internal_sma' ? 'SMP IT Ummul Quro' : ''),
    promoName: initialPromo,
    promoBenefit: autoPromoBenefit,
    infoSource:
      initial?.infoSource ||
      (track === 'internal_sma'
        ? 'Santri Internal Kelas IX'
        : 'Media Sosial (IG / TikTok / YouTube)'),
    infoSourceDetail: initial?.infoSourceDetail || '',
    parentName: initial?.parentName || '',
    parentPhone: initial?.parentPhone || '',
    status: initial?.status || 'mendaftar',
    statusCategoryReason: initial?.statusCategoryReason || '',
    statusReason: initial?.statusReason || '',
    selectionSchedule: initial?.selectionSchedule || '',
    paymentStatus: initial?.paymentStatus
      ? normalizePaymentStatus(initial.paymentStatus)
      : track === 'internal_sma'
        ? 'lunas_pendaftaran'
        : DEFAULT_PAYMENT_STATUS,
    registrationFeeAmount:
      track === 'internal_sma'
        ? 0
        : initial?.registrationFeeAmount !== undefined
          ? normalizeRegistrationFee(initial.registrationFeeAmount)
          : DEFAULT_REGISTRATION_FEE,
    followUpNotes: initial?.followUpNotes || '',
    linkedLeadId: initial?.linkedLeadId || '',
    skipAutoLeadSync: Boolean(initial?.skipAutoLeadSync),
    registrationDate:
      initial?.registrationDate || new Date().toISOString().slice(0, 10),
    hasNoYoungerSibling: Boolean(initial?.hasNoYoungerSibling),
    youngerSiblings: normalizeYoungerSiblings(initial?.youngerSiblings),
  };
}

export function ApplicantFormModal({
  open,
  editingApplicant,
  initialValues,
  recentApplicants = [],
  availableYears,
  defaultAcademicYear,
  onClose,
  onSubmit,
}: ApplicantFormModalProps) {
  const promoMemory = useMemo(
    () => computePromoBenefitMemory(recentApplicants),
    [recentApplicants]
  );

  const promoMemoryRef = useRef(promoMemory);
  promoMemoryRef.current = promoMemory;

  const recentApplicantsRef = useRef(recentApplicants);
  recentApplicantsRef.current = recentApplicants;

  const [form, setForm] = useState<ApplicantFormInput>(() =>
    buildDefaultForm(
      editingApplicant,
      defaultAcademicYear,
      promoMemory,
      recentApplicants,
      initialValues
    )
  );
  const [feeInput, setFeeInput] = useState<string>(() =>
    String(
      buildDefaultForm(
        editingApplicant,
        defaultAcademicYear,
        promoMemory,
        recentApplicants,
        initialValues
      ).registrationFeeAmount
    )
  );
  const [manualBenefitMode, setManualBenefitMode] = useState(false);
  const [isCustomCodeEdited, setIsCustomCodeEdited] = useState(false);
  const [syncToLeads, setSyncToLeads] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const editingApplicantId = editingApplicant?.id ?? null;

  useEffect(() => {
    if (open) {
      const nextForm = buildDefaultForm(
        editingApplicant,
        defaultAcademicYear,
        promoMemoryRef.current,
        recentApplicantsRef.current,
        initialValues
      );
      setForm(nextForm);
      setFeeInput(String(nextForm.registrationFeeAmount));
      setManualBenefitMode(false);
      setIsCustomCodeEdited(Boolean(initialValues?.registrationCode));
      setSyncToLeads(true);
      setError(null);
    }
    // Intentionally re-initialize only when modal opens or target applicant changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingApplicantId, defaultAcademicYear, initialValues]);

  if (!open) return null;

  const handleTrackChange = (track: RegistrationTrack) => {
    const targetLevel = deriveTargetLevel(track);

    setForm((prev) => {
      const nextRegistrationCode =
        !editingApplicant && !isCustomCodeEdited
          ? generateNextRegistrationCode(
              track,
              prev.academicYear,
              recentApplicantsRef.current
            )
          : prev.registrationCode;

      const nextInfoSource =
        track === 'internal_sma'
          ? 'Santri Internal Kelas IX'
          : prev.infoSource === 'Santri Internal Kelas IX'
            ? 'Media Sosial (IG / TikTok / YouTube)'
            : prev.infoSource;

      const nextEnrollmentType = normalizeEnrollmentType(
        prev.enrollmentType,
        track
      );
      const nextTargetGrade = normalizeTargetGrade(
        prev.targetGrade,
        track,
        nextEnrollmentType
      );
      const nextOriginLevel: OriginSchoolLevel =
        track === 'internal_sma'
          ? 'SMP IT (Internal)'
          : track === 'eksternal_smp'
            ? nextEnrollmentType === 'pindahan'
              ? 'SMP / MTs (Eksternal)'
              : 'SD / MI'
            : nextEnrollmentType === 'pindahan'
              ? 'SMA / MA (Eksternal)'
              : 'SMP / MTs (Eksternal)';

      return {
        ...prev,
        registrationCode: nextRegistrationCode,
        track,
        targetLevel,
        enrollmentType: nextEnrollmentType,
        targetGrade: nextTargetGrade,
        originSchoolLevel: nextOriginLevel,
        originClass:
          track === 'internal_sma'
            ? prev.originClass && prev.originClass !== '-'
              ? prev.originClass
              : prev.gender === 'Putra'
                ? '9A Putra'
                : '9B Putri'
            : '-',
        originSchoolName:
          track === 'internal_sma'
            ? !prev.originSchoolName.trim() ||
              prev.originSchoolName.includes('(Internal)')
              ? 'SMP IT Ummul Quro'
              : prev.originSchoolName
            : prev.originSchoolName === 'SMP IT Ummul Quro' ||
                prev.originSchoolName.includes('(Internal)')
              ? ''
              : prev.originSchoolName,
        promoName:
          track === 'internal_sma'
            ? !editingApplicant || prev.promoName === 'Reguler / Tanpa Promo'
              ? PROMO_INTERNAL_NAME
              : prev.promoName
            : prev.promoName === PROMO_INTERNAL_NAME
              ? 'Reguler / Tanpa Promo'
              : prev.promoName,
        promoBenefit:
          track === 'internal_sma'
            ? PROMO_INTERNAL_BENEFIT
            : prev.track === 'internal_sma'
              ? promoMemoryRef.current.lastOverall || DEFAULT_PROMO_BENEFIT
              : prev.promoBenefit,
        infoSource: nextInfoSource,
        infoSourceDetail:
          nextInfoSource !== prev.infoSource ? '' : prev.infoSourceDetail,
        status:
          track === 'internal_sma' && prev.status === 'tes_seleksi'
            ? 'mendaftar'
            : prev.status,
        selectionSchedule:
          track === 'internal_sma' ? '' : prev.selectionSchedule,
        paymentStatus:
          track === 'internal_sma'
            ? prev.paymentStatus === 'cicilan_daftar_ulang' ||
              prev.paymentStatus === 'lunas_daftar_ulang'
              ? prev.paymentStatus
              : 'lunas_pendaftaran'
            : prev.track === 'internal_sma' && !editingApplicant
              ? DEFAULT_PAYMENT_STATUS
              : prev.paymentStatus,
        registrationFeeAmount:
          track === 'internal_sma'
            ? 0
            : prev.track === 'internal_sma'
              ? editingApplicant && editingApplicant.track !== 'internal_sma'
                ? normalizeRegistrationFee(editingApplicant.registrationFeeAmount)
                : DEFAULT_REGISTRATION_FEE
              : prev.registrationFeeAmount,
      };
    });
    if (track === 'internal_sma') {
      setFeeInput('0');
    } else if (form.track === 'internal_sma') {
      const restored =
        editingApplicant && editingApplicant.track !== 'internal_sma'
          ? normalizeRegistrationFee(editingApplicant.registrationFeeAmount)
          : DEFAULT_REGISTRATION_FEE;
      setFeeInput(String(restored));
    }
  };

  const handlePromoSelect = (promoName: string) => {
    const matched = PROMO_OPTIONS.find((p) => p.name === promoName);
    const rememberedForPromo = promoMemory.byPromo[promoName];

    const isAnakKaryawan = isAnakKaryawanPromoName(promoName);
    const nextBenefit =
      promoName.trim().toLowerCase() === PROMO_INTERNAL_NAME.toLowerCase()
        ? PROMO_INTERNAL_BENEFIT
        : promoName.trim().toLowerCase() === PROMO_KELUARGA_JAUH_NAME.toLowerCase()
          ? PROMO_KELUARGA_JAUH_BENEFIT
          : isAnakKaryawan
            ? rememberedForPromo || ''
            : rememberedForPromo ||
              promoMemory.lastOverall ||
              (matched ? matched.benefit : DEFAULT_PROMO_BENEFIT);

    setManualBenefitMode(isAnakKaryawan && !rememberedForPromo);
    setForm((prev) => {
      const shouldSuggestSiblingSource =
        !editingApplicant &&
        promoName === 'Promo Adik Kandung Santri' &&
        prev.track !== 'internal_sma' &&
        (!prev.infoSource ||
          prev.infoSource === 'Media Sosial (IG / TikTok / YouTube)' ||
          prev.infoSource === 'Saudara / Kerabat');
      return {
        ...prev,
        promoName,
        promoBenefit: nextBenefit,
        infoSource: shouldSuggestSiblingSource
          ? SIBLING_INFO_SOURCE
          : prev.infoSource,
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.track !== 'internal_sma' && feeInput.trim() === '') {
      setError('Nominal Biaya Pendaftaran wajib diisi (isi 0 jika gratis).');
      return;
    }
    const validationErr = validateApplicantInput(form);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(form, {
        syncToLeads:
          !editingApplicant && form.track !== 'internal_sma' ? syncToLeads : false,
      });
      if (form.track !== 'internal_sma') {
        savePromoBenefitStorage(form.promoName, form.promoBenefit);
      }
      onClose();
    } catch (err) {
      setError(
        formatFirestoreErrorForUi(err, 'Gagal menyimpan data pendaftar.')
      );
    } finally {
      setSaving(false);
    }
  };

  const editingBenefit =
    editingApplicant?.promoBenefit &&
    !isLegacyPromoBenefit(editingApplicant.promoBenefit)
      ? normalizeSingleLineBenefit(editingApplicant.promoBenefit)
      : '';
  const customHistory = promoMemory.history.filter(
    (item) => !isStandardPromoBenefitPreset(item) && !isLegacyPromoBenefit(item)
  );
  const allBenefitChoices = Array.from(
    new Set([
      ...PROMO_BENEFIT_PRESETS,
      ...customHistory,
      ...(editingBenefit ? [editingBenefit] : []),
    ])
  );
  const isValueInChoices = allBenefitChoices.includes(form.promoBenefit);
  const showManualBenefitInput = manualBenefitMode || !isValueInChoices;

  const infoSourceHint = getInfoSourceDetailHint(form.infoSource);

  const siblingsList = form.youngerSiblings || [];
  const kkSummary = getSiblingKkCheckSummary({
    reRegistrationDocs: editingApplicant?.reRegistrationDocs,
    hasNoYoungerSibling: form.hasNoYoungerSibling,
    youngerSiblings: siblingsList,
  });

  const handleAddSibling = () => {
    setForm((prev) => {
      const current = prev.youngerSiblings || [];
      if (current.length >= 10) return prev;
      return {
        ...prev,
        hasNoYoungerSibling: false,
        youngerSiblings: [
          ...current,
          {
            id: `sib_${Date.now()}_${current.length + 1}`,
            name: '',
            gender: '',
            birthYear: '',
            notes: '',
          },
        ],
      };
    });
  };

  const handleUpdateSibling = (
    idx: number,
    patch: Partial<YoungerSiblingEntry>
  ) => {
    setForm((prev) => {
      const current = [...(prev.youngerSiblings || [])];
      if (!current[idx]) return prev;
      current[idx] = { ...current[idx], ...patch };
      return {
        ...prev,
        youngerSiblings: current,
      };
    });
  };

  const handleRemoveSibling = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      youngerSiblings: (prev.youngerSiblings || []).filter((_, i) => i !== idx),
    }));
  };

  const needsReason =
    form.status === 'ragu' || form.status === 'mengundurkan_diri';
  const reasonCategories =
    form.status === 'ragu'
      ? DOUBT_REASON_CATEGORIES
      : WITHDRAWAL_REASON_CATEGORIES;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {editingApplicant
                ? `Edit Data Pendaftar — ${editingApplicant.fullName}`
                : 'Formulir Pendaftaran Santri Baru (PSB)'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih alur internal kelas 9 SMP IT → SMA IT atau alur eksternal SMP IT / SMA IT
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 overflow-y-auto space-y-6 flex-1">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 leading-relaxed">
                {error}
              </div>
            )}

          {/* Section 1: Jalur Pendaftaran */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-700">
              Jalur Pendaftaran &amp; Jenjang Tujuan
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  {
                    id: 'internal_sma',
                    title: 'Internal Kelas 9 → SMA IT',
                    desc: 'Santri kelas 9 Putra/Putri SMP IT lanjut SMA IT',
                  },
                  {
                    id: 'eksternal_smp',
                    title: 'Eksternal → SMP IT',
                    desc: 'Pendaftar umum lulusan SD / MI sederajat',
                  },
                  {
                    id: 'eksternal_sma',
                    title: 'Eksternal → SMA IT',
                    desc: 'Pendaftar umum lulusan SMP / MTs luar',
                  },
                ] as const
              ).map((opt) => {
                const active = form.track === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleTrackChange(opt.id)}
                    className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-teal-50 border-teal-700 text-teal-950'
                        : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5 leading-snug">
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            {form.track !== 'internal_sma' && (
              <div className="pt-2 grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div
                  className={
                    form.enrollmentType === 'pindahan'
                      ? 'sm:col-span-7'
                      : 'sm:col-span-12'
                  }
                >
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tipe Pendaftar
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['reguler', 'pindahan'] as EnrollmentType[]).map((type) => {
                      const active =
                        normalizeEnrollmentType(
                          form.enrollmentType,
                          form.track
                        ) === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => {
                            const nextGrade = normalizeTargetGrade(
                              form.targetGrade,
                              form.track,
                              type
                            );
                            const nextOriginSchoolLevel: OriginSchoolLevel =
                              form.track === 'eksternal_smp'
                                ? type === 'pindahan'
                                  ? 'SMP / MTs (Eksternal)'
                                  : 'SD / MI'
                                : type === 'pindahan'
                                  ? 'SMA / MA (Eksternal)'
                                  : 'SMP / MTs (Eksternal)';
                            setForm((prev) => ({
                              ...prev,
                              enrollmentType: type,
                              targetGrade: nextGrade,
                              originSchoolLevel: nextOriginSchoolLevel,
                            }));
                          }}
                          className={`px-3 py-2 text-xs font-semibold rounded-lg border text-left transition-colors cursor-pointer ${
                            active
                              ? type === 'pindahan'
                                ? 'bg-indigo-50 border-indigo-600 text-indigo-950'
                                : 'bg-teal-50 border-teal-700 text-teal-950'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          {ENROLLMENT_TYPE_LABELS[type]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {form.enrollmentType === 'pindahan' && (
                  <div className="sm:col-span-5">
                    <label
                      htmlFor="applicant-target-grade"
                      className="block text-xs font-semibold text-indigo-900 mb-1.5"
                    >
                      Kelas Tujuan *
                    </label>
                    <select
                      id="applicant-target-grade"
                      value={normalizeTargetGrade(
                        form.targetGrade,
                        form.track,
                        'pindahan'
                      )}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          targetGrade: e.target.value as TargetGrade,
                        }))
                      }
                      className="w-full px-3 py-2 text-sm font-semibold border border-indigo-300 rounded-lg bg-indigo-50/40 text-indigo-950 focus:outline-none focus:border-indigo-700"
                    >
                      {TRANSFER_GRADE_OPTIONS[form.targetLevel].map((grade) => (
                        <option key={grade} value={grade}>
                          {grade} ({form.targetLevel})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section 2: Identitas Calon Santri */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 pt-2 border-t border-slate-100">
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tahun Ajaran (TA) *
              </label>
              <select
                value={form.academicYear}
                onChange={(e) => {
                  const nextYear = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    academicYear: nextYear,
                    registrationCode:
                      !editingApplicant && !isCustomCodeEdited
                        ? generateNextRegistrationCode(
                            prev.track,
                            nextYear,
                            recentApplicantsRef.current
                          )
                        : prev.registrationCode,
                  }));
                }}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 bg-white"
              >
                {Array.from(new Set([...availableYears, form.academicYear])).map(
                  (yr) => (
                    <option key={yr} value={yr}>
                      TA {yr}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="sm:col-span-3">
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-medium text-slate-700">
                  Kode Pendaftaran *
                </label>
                {!editingApplicant && isCustomCodeEdited && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomCodeEdited(false);
                      setForm((prev) => ({
                        ...prev,
                        registrationCode: generateNextRegistrationCode(
                          prev.track,
                          prev.academicYear,
                          recentApplicantsRef.current
                        ),
                      }));
                    }}
                    className="text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer"
                  >
                    Otomatis
                  </button>
                )}
              </div>
              <input
                type="text"
                value={form.registrationCode}
                onChange={(e) => {
                  setIsCustomCodeEdited(true);
                  setForm({
                    ...form,
                    registrationCode: e.target.value.toUpperCase(),
                  });
                }}
                placeholder={
                  form.track === 'internal_sma'
                    ? 'PSB-INT-0001'
                    : form.track === 'eksternal_smp'
                      ? 'PSB-SMP-0001'
                      : 'PSB-SMA-0001'
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                required
              />
              <p className="text-[11px] text-slate-500 mt-1 leading-tight">
                Urutan otomatis 4 digit (PSB-INT terpisah, PSB-SMP &amp; PSB-SMA satu urutan gabungan)
              </p>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Lengkap Calon Santri *
              </label>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Nama sesuai akta / ijazah"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Putra / Putri *
              </label>
              <select
                value={form.gender}
                onChange={(e) =>
                  setForm({ ...form, gender: e.target.value as Gender })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 bg-white"
              >
                <option value="Putra">Putra</option>
                <option value="Putri">Putri</option>
              </select>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tanggal Pendaftaran
              </label>
              <input
                type="date"
                value={form.registrationDate}
                onChange={(e) =>
                  setForm({ ...form, registrationDate: e.target.value })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 bg-white"
              />
            </div>

            {form.track === 'internal_sma' && (
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kelas 9 Asal (Putra / Putri) *
                </label>
                <input
                  type="text"
                  value={form.originClass}
                  onChange={(e) =>
                    setForm({ ...form, originClass: e.target.value })
                  }
                  placeholder="Contoh: 9A Putra / 9B Putri"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>
            )}

            <div className={form.track === 'internal_sma' ? 'sm:col-span-4' : 'sm:col-span-5'}>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jenjang Asal Sekolah *
              </label>
              <select
                value={form.originSchoolLevel}
                onChange={(e) =>
                  setForm({
                    ...form,
                    originSchoolLevel: e.target.value as OriginSchoolLevel,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 bg-white"
              >
                <option value="SMP IT (Internal)">SMP IT (Internal)</option>
                <option value="SD / MI">SD / MI</option>
                <option value="SMP / MTs (Eksternal)">SMP / MTs (Eksternal)</option>
                <option value="SMA / MA (Eksternal)">SMA / MA (Eksternal)</option>
                <option value="PKBM / Lainnya">PKBM / Lainnya</option>
              </select>
            </div>

            <div className={form.track === 'internal_sma' ? 'sm:col-span-4' : 'sm:col-span-7'}>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Sekolah Asal *
              </label>
              <input
                type="text"
                value={form.originSchoolName}
                onChange={(e) =>
                  setForm({ ...form, originSchoolName: e.target.value })
                }
                placeholder={
                  form.track === 'internal_sma'
                    ? 'SMP IT Ummul Quro'
                    : form.enrollmentType === 'pindahan'
                      ? form.track === 'eksternal_smp'
                        ? 'Nama SMP/MTs Asal'
                        : 'Nama SMA/MA Asal'
                      : form.track === 'eksternal_smp'
                        ? 'Nama SD / MI asal'
                        : 'Nama SMP / MTs asal'
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                required
              />
            </div>
          </div>

          {/* Section 3: Domisili & Data Wali */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 pt-2 border-t border-slate-100">
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kota / Kabupaten Domisili *
              </label>
              <input
                type="text"
                value={form.domicileCity}
                onChange={(e) =>
                  setForm({ ...form, domicileCity: e.target.value })
                }
                placeholder="Contoh: Kota Depok"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                required
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Provinsi Domisili *
              </label>
              <input
                type="text"
                value={form.domicileProvince}
                onChange={(e) =>
                  setForm({ ...form, domicileProvince: e.target.value })
                }
                placeholder="Contoh: Jawa Barat"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                required
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alamat Lengkap Domisili
              </label>
              <input
                type="text"
                value={form.domicileAddress}
                onChange={(e) =>
                  setForm({ ...form, domicileAddress: e.target.value })
                }
                placeholder="Jalan, RT/RW, Kecamatan"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Orang Tua / Wali *
              </label>
              <input
                type="text"
                value={form.parentName}
                onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                placeholder="Nama lengkap wali santri"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                required
              />
            </div>
            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                No. WhatsApp / Telepon Wali *
              </label>
              <input
                type="text"
                value={form.parentPhone}
                onChange={(e) => setForm({ ...form, parentPhone: e.target.value })}
                placeholder="0812-xxxx-xxxx"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                required
              />
            </div>
          </div>

          {/* Section 4: Program Promo Awal Tahun & Sumber Informasi Pesantren */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div
              className={
                form.track === 'internal_sma' &&
                !isAnakKaryawanPromoName(form.promoName)
                  ? 'sm:col-span-2'
                  : ''
              }
            >
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Program Promo Awal Tahun *
              </label>
              <select
                value={
                  PROMO_OPTIONS.some((p) => p.name === form.promoName)
                    ? form.promoName
                    : 'CUSTOM'
                }
                onChange={(e) => {
                  if (e.target.value === 'CUSTOM') {
                    setForm({ ...form, promoName: '' });
                  } else {
                    handlePromoSelect(e.target.value);
                  }
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 bg-white"
              >
                {PROMO_OPTIONS.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
                <option value="CUSTOM">Tulis Promo Khusus Lain...</option>
              </select>
              {form.track === 'internal_sma' &&
                !isAnakKaryawanPromoName(form.promoName) && (
                  <p className="text-[11px] text-slate-500 mt-1 leading-tight">
                    Potongan biaya awal tahun jalur internal diatur otomatis di fitur Keuangan Awal Tahun (TU).
                  </p>
                )}
              {!PROMO_OPTIONS.some((p) => p.name === form.promoName) && (
                <input
                  type="text"
                  value={form.promoName}
                  onChange={(e) => setForm({ ...form, promoName: e.target.value })}
                  placeholder="Tulis nama / kode promo"
                  className="mt-2 w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
              )}
            </div>

            {(form.track !== 'internal_sma' ||
              isAnakKaryawanPromoName(form.promoName)) && (
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Rincian Potongan / Benefit Promo
                  </label>
                  <div className="flex items-center gap-2.5 shrink-0">
                    {promoMemory.lastOverall &&
                      form.promoBenefit !== promoMemory.lastOverall && (
                        <button
                          type="button"
                          onClick={() => {
                            setManualBenefitMode(false);
                            setForm({ ...form, promoBenefit: promoMemory.lastOverall });
                          }}
                          className="text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer truncate max-w-[140px]"
                          title={`Isi otomatis: ${promoMemory.lastOverall}`}
                        >
                          Pakai terakhir
                        </button>
                      )}
                    {showManualBenefitInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setManualBenefitMode(false);
                          if (!allBenefitChoices.includes(form.promoBenefit)) {
                            setForm({ ...form, promoBenefit: DEFAULT_PROMO_BENEFIT });
                          }
                        }}
                        className="text-[11px] font-semibold text-slate-600 hover:text-teal-700 hover:underline cursor-pointer"
                      >
                        Pilih daftar
                      </button>
                    )}
                  </div>
                </div>
                {showManualBenefitInput ? (
                  <>
                    <input
                      type="text"
                      aria-label="Rincian Potongan Manual"
                      value={form.promoBenefit}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          promoBenefit: e.target.value.replace(/[\r\n]+/g, ' '),
                        })
                      }
                      placeholder={
                        isAnakKaryawanPromoName(form.promoName)
                          ? 'Contoh: Potongan Rp 5.000.000 atau 50%'
                          : 'Ketik rincian potongan di sini...'
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                    />
                    {isAnakKaryawanPromoName(form.promoName) && (
                      <p className="text-[11px] text-slate-500 mt-1 leading-tight">
                        Isi nominal potongan (misal: Potongan Rp 5.000.000) agar tagihan keuangan TU otomatis dikurangi nominal tersebut.
                      </p>
                    )}
                  </>
                ) : (
                  <select
                    aria-label="Pilihan Rincian Potongan"
                    value={form.promoBenefit}
                    onChange={(e) => {
                      if (e.target.value === '__MANUAL__') {
                        setManualBenefitMode(true);
                      } else {
                        setManualBenefitMode(false);
                        setForm({ ...form, promoBenefit: e.target.value });
                      }
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 bg-white"
                  >
                    <optgroup label="Pilihan Potongan Uang Bangunan">
                      {PROMO_BENEFIT_PRESETS.map((item) => (
                        <option key={`preset_${item}`} value={item}>
                          {promoMemory.lastOverall === item ? `${item} (Terakhir)` : item}
                        </option>
                      ))}
                    </optgroup>
                    {customHistory.length > 0 && (
                      <optgroup label="Dari Pengisian Data Terakhir">
                        {customHistory.map((item) => (
                          <option key={`hist_${item}`} value={item}>
                            {promoMemory.lastOverall === item ? `${item} (Terakhir)` : item}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {editingBenefit &&
                      !PROMO_BENEFIT_PRESETS.includes(editingBenefit) &&
                      !customHistory.includes(editingBenefit) && (
                        <option value={editingBenefit}>{editingBenefit}</option>
                      )}
                    <option value="__MANUAL__">Tulis / Ubah Manual...</option>
                  </select>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sumber Informasi Pesantren *
              </label>
              <select
                value={
                  INFO_SOURCE_OPTIONS.includes(form.infoSource)
                    ? form.infoSource
                    : 'LAINNYA'
                }
                onChange={(e) => {
                  if (e.target.value === 'LAINNYA') {
                    setForm({ ...form, infoSource: '' });
                  } else {
                    setForm({ ...form, infoSource: e.target.value });
                  }
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 bg-white"
              >
                {INFO_SOURCE_OPTIONS.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
                <option value="LAINNYA">Tulis Sumber Informasi Lain...</option>
              </select>
              {!INFO_SOURCE_OPTIONS.includes(form.infoSource) && (
                <input
                  type="text"
                  value={form.infoSource}
                  onChange={(e) =>
                    setForm({ ...form, infoSource: e.target.value })
                  }
                  placeholder="Tulis sumber informasi"
                  className="mt-2 w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sub Detail: {infoSourceHint.label}
              </label>
              <input
                type="text"
                value={form.infoSourceDetail}
                onChange={(e) =>
                  setForm({ ...form, infoSourceDetail: e.target.value })
                }
                placeholder={infoSourceHint.placeholder}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
              <p className="text-[11px] text-slate-500 mt-1 leading-tight">
                Opsional — isi detail manual (misal nama saudara/teman atau platform medsos spesifik)
              </p>
            </div>
          </div>

          {/* Section 5: Status Proses Pendaftaran */}
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Status Proses Pendaftaran *
                </label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      status: e.target.value as RegistrationStatus,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 bg-white"
                >
                  {(
                    [
                      'mendaftar',
                      'ragu',
                      'tes_seleksi',
                      'diterima',
                      'mengundurkan_diri',
                    ] as RegistrationStatus[]
                  )
                    .filter(
                      (st) => !(form.track === 'internal_sma' && st === 'tes_seleksi')
                    )
                    .map((st) => (
                    <option key={st} value={st}>
                      {STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>

              {form.track !== 'internal_sma' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jadwal / Keterangan Tes Seleksi
                  </label>
                  <input
                    type="text"
                    value={form.selectionSchedule}
                    onChange={(e) =>
                      setForm({ ...form, selectionSchedule: e.target.value })
                    }
                    placeholder="Contoh: Sabtu, 19 Des 2026 · 08.00 WIB"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                  />
                </div>
              )}
            </div>

            {form.track === 'internal_sma' ? (
              <div className="p-3.5 rounded-lg bg-slate-50/70 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-slate-700">
                    Biaya Pendaftaran Jalur Internal (Gratis)
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-tight">
                    Status pembayaran pendaftaran dinonaktifkan karena biaya pendaftaran jalur internal adalah Gratis (Rp 0).
                  </p>
                </div>
                <span className="text-xs font-bold font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md shrink-0">
                  Rp 0 · Gratis
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="p-3.5 rounded-lg bg-slate-50/70 border border-slate-200">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="block text-xs font-semibold text-slate-800">
                      Nominal Biaya Pendaftaran (Rp) *
                    </label>
                    <span className="text-[11px] font-medium text-emerald-700">
                      Lunas Daftar
                    </span>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={100000000}
                    step={1}
                    value={feeInput}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === '') {
                        setFeeInput('');
                        return;
                      }
                      const parsed = Math.max(0, Math.round(Number(raw)));
                      if (Number.isFinite(parsed)) {
                        setFeeInput(raw);
                        setForm((prev) => ({
                          ...prev,
                          registrationFeeAmount: Math.min(100000000, parsed),
                        }));
                      }
                    }}
                    placeholder="300000"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border rounded-lg focus:outline-none bg-white border-slate-200 focus:border-teal-700"
                    required
                  />
                  <p className="text-[11px] text-slate-500 mt-1.5 leading-tight tabular-nums">
                    {feeInput.trim() === ''
                      ? 'Isi 0 jika gratis biaya pendaftaran'
                      : `Terbaca: ${formatRupiah(form.registrationFeeAmount)}${form.registrationFeeAmount === 0 ? ' (Gratis)' : ''} · Standar Rp 300.000 (ubah jika promo)`}
                  </p>
                </div>

                <div className="p-3.5 rounded-lg bg-slate-50/70 border border-slate-200">
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Status Pembayaran Pendaftaran *
                  </label>
                  {editingApplicant &&
                  (form.paymentStatus === 'cicilan_daftar_ulang' ||
                    form.paymentStatus === 'lunas_daftar_ulang') ? (
                    <div className="space-y-1.5">
                      <div className="px-3 py-2 text-sm font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                        {PAYMENT_STATUS_LABELS[form.paymentStatus]}
                      </div>
                      <p className="text-[11px] text-slate-500 leading-tight">
                        Cicilan &amp; pelunasan Biaya Awal Tahun dikelola terpisah di menu{' '}
                        <span className="font-semibold text-slate-700">Keuangan Awal Tahun (TU)</span>.
                      </p>
                    </div>
                  ) : (
                    <>
                      <select
                        value={
                          INITIAL_PAYMENT_STATUS_OPTIONS.includes(form.paymentStatus)
                            ? form.paymentStatus
                            : DEFAULT_PAYMENT_STATUS
                        }
                        onChange={(e) =>
                          setForm({
                            ...form,
                            paymentStatus: e.target.value as PaymentStatus,
                          })
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 bg-white"
                      >
                        {INITIAL_PAYMENT_STATUS_OPTIONS.map((pst) => (
                          <option key={pst} value={pst}>
                            {PAYMENT_STATUS_LABELS[pst]}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-slate-500 mt-1.5 leading-tight">
                        Opsi awal pendaftaran: Belum Bayar atau Lunas Pendaftaran. Cicilan &amp; pelunasan Biaya Awal Tahun dikelola Tim TU di menu Keuangan Awal Tahun.
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}

            {needsReason && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                <div className="text-xs font-bold text-slate-800">
                  {form.status === 'ragu'
                    ? 'Detail Alasan Ragu-ragu (Wajib)'
                    : 'Detail Alasan Mengundurkan Diri (Wajib)'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Kategori Alasan
                    </label>
                    <select
                      value={form.statusCategoryReason}
                      onChange={(e) =>
                        setForm({ ...form, statusCategoryReason: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 bg-white"
                    >
                      <option value="">Pilih kategori alasan...</option>
                      {reasonCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Penjelasan Alasan *
                    </label>
                    <input
                      type="text"
                      value={form.statusReason}
                      onChange={(e) =>
                        setForm({ ...form, statusReason: e.target.value })
                      }
                      placeholder="Tuliskan alasan lengkap dari calon wali/santri..."
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                      required
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Catatan Tindak Lanjut Panitia PSB
              </label>
              <textarea
                rows={2}
                value={form.followUpNotes}
                onChange={(e) =>
                  setForm({ ...form, followUpNotes: e.target.value })
                }
                placeholder="Catatan komunikasi, kelengkapan berkas, atau rencana follow-up..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          {/* Section 6: Data Adik Kandung (Berdasarkan KK) */}
          <div className="p-4 rounded-xl bg-sky-50/40 border border-sky-200 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <Users className="w-4 h-4 text-sky-800 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-sky-900">
                    Data Adik Kandung (Berdasarkan KK)
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Input data adik dari Kartu Keluarga agar estimasi Tahun Ajaran PSB otomatis terhitung dan terbawa ke Data Santri Aktif.
                  </p>
                </div>
              </div>
              {kkSummary.isDone ? (
                <span className="inline-flex items-center px-2.5 py-1 text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-md shrink-0">
                  ✅ Data Adik KK Selesai
                </span>
              ) : kkSummary.needsCheck ? (
                <span className="inline-flex items-center px-2.5 py-1 text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-300 rounded-md shrink-0">
                  ⚠️ Adik KK Belum Dicek
                </span>
              ) : null}
            </div>

            <label className="flex items-center gap-2.5 p-2.5 bg-white border border-sky-200 rounded-lg cursor-pointer hover:bg-sky-50/50 transition-colors">
              <input
                type="checkbox"
                checked={form.hasNoYoungerSibling === true}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setForm((prev) => ({
                    ...prev,
                    hasNoYoungerSibling: checked,
                  }));
                }}
                className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600 cursor-pointer shrink-0"
              />
              <div>
                <div className="text-xs font-semibold text-slate-800">
                  Tidak memiliki adik / Anak bungsu
                </div>
                <div className="text-[11px] text-slate-500">
                  Centang jika di Kartu Keluarga (KK) tidak tercantum adik kandung di bawah pendaftar.
                </div>
              </div>
            </label>

            {form.hasNoYoungerSibling !== true && (
              <div className="space-y-3">
                {siblingsList.length === 0 ? (
                  <div className="p-3 bg-white border border-dashed border-sky-300 rounded-lg flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-slate-600">
                      Belum ada data adik kandung yang diinput dari KK.
                    </span>
                    <button
                      type="button"
                      onClick={handleAddSibling}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky-700 text-white text-xs font-semibold rounded-lg hover:bg-sky-800 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Adik dari KK</span>
                    </button>
                  </div>
                ) : (
                  <>
                    {siblingsList.map((sib, idx) => {
                      const activeTaInfo = getCurrentActiveAcademicYearInfo();
                      return (
                        <div
                          key={sib.id || idx}
                          className="p-3.5 bg-white border border-sky-200 rounded-lg space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-800">
                              Adik Kandung #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveSibling(idx)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Hapus</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Nama Adik *
                              </label>
                              <input
                                type="text"
                                value={sib.name}
                                onChange={(e) =>
                                  handleUpdateSibling(idx, {
                                    name: e.target.value,
                                  })
                                }
                                placeholder="Contoh: Zaydan Al-Fatih"
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-teal-700"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Jenis Kelamin (L/P)
                              </label>
                              <select
                                value={sib.gender}
                                onChange={(e) =>
                                  handleUpdateSibling(idx, {
                                    gender: e.target.value as '' | 'L' | 'P',
                                  })
                                }
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-teal-700"
                              >
                                <option value="">Pilih L / P (Opsional)</option>
                                <option value="L">Laki-laki (L)</option>
                                <option value="P">Perempuan (P)</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Tahun Lahir (4 Digit) *
                              </label>
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={4}
                                value={sib.birthYear}
                                onChange={(e) =>
                                  handleUpdateSibling(idx, {
                                    birthYear: e.target.value
                                      .replace(/\D/g, '')
                                      .slice(0, 4),
                                  })
                                }
                                placeholder="Contoh: 2016"
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-mono tabular-nums focus:outline-none focus:border-teal-700"
                              />
                            </div>
                          </div>

                          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="text-[10.5px] font-bold uppercase tracking-wide text-sky-900">
                                Estimasi Otomatis Tahun Ajaran (TA) PSB
                              </div>
                              <span className="text-[10px] font-mono font-semibold text-slate-600">
                                TA Aktif {activeTaInfo.activeAcademicYear} · TA PSB{' '}
                                {activeTaInfo.psbAcademicYear}
                              </span>
                            </div>
                            {(() => {
                              const gradeEstimate =
                                estimateSiblingPsbYearsFromGrade(
                                  sib.actualGrade
                                );
                              const birthEstimate = estimateSiblingPsbYears(
                                sib.birthYear
                              );

                              if (gradeEstimate) {
                                return (
                                  <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-bold bg-teal-100 text-teal-900 border border-teal-300 rounded-md">
                                        ✅ Terverifikasi: {gradeEstimate.gradeLabel}
                                      </span>
                                      {gradeEstimate.smpBadgeLabel && (
                                        <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-md tabular-nums">
                                          {gradeEstimate.smpBadgeLabel}
                                        </span>
                                      )}
                                      {gradeEstimate.smaBadgeLabel && (
                                        <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-bold bg-indigo-50 text-indigo-900 border border-indigo-200 rounded-md tabular-nums">
                                          {gradeEstimate.smaBadgeLabel}
                                        </span>
                                      )}
                                      {!gradeEstimate.smpBadgeLabel &&
                                        !gradeEstimate.smaBadgeLabel && (
                                          <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-300 rounded-md">
                                            Sudah melewati jenjang PSB SMP &amp; SMA
                                          </span>
                                        )}
                                    </div>
                                    <p className="text-[10.5px] text-teal-700">
                                      Perhitungan target TA otomatis disesuaikan berdasarkan koreksi kelas asli di TA Aktif {gradeEstimate.activeAcademicYear}.
                                    </p>
                                  </div>
                                );
                              }

                              if (birthEstimate) {
                                return (
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-900 border border-amber-200 rounded-md">
                                      {birthEstimate.estimatedSdGradeLabel}
                                    </span>
                                    {birthEstimate.smpBadgeLabel && (
                                      <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-md tabular-nums">
                                        {birthEstimate.smpBadgeLabel}
                                      </span>
                                    )}
                                    {birthEstimate.smaBadgeLabel && (
                                      <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-bold bg-indigo-50 text-indigo-900 border border-indigo-200 rounded-md tabular-nums">
                                        {birthEstimate.smaBadgeLabel}
                                      </span>
                                    )}
                                    {!birthEstimate.smpBadgeLabel &&
                                      !birthEstimate.smaBadgeLabel && (
                                        <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-300 rounded-md">
                                          Sudah melewati jenjang PSB SMP &amp; SMA
                                        </span>
                                      )}
                                  </div>
                                );
                              }

                              return (
                                <p className="text-[11px] text-slate-500">
                                  Pilih kelas asli atau isi 4 digit Tahun Lahir untuk menghitung otomatis perkiraan kelas saat ini (berdasarkan TA Aktif {activeTaInfo.activeAcademicYear}) dan target TA PSB SMP/SMA.
                                </p>
                              );
                            })()}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Pilihan Cepat Kelas Asli (Koreksi)
                              </label>
                              <select
                                value={normalizeSiblingGradeValue(
                                  sib.actualGrade
                                )}
                                onChange={(e) =>
                                  handleUpdateSibling(idx, {
                                    actualGrade: e.target.value,
                                  })
                                }
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-teal-700 font-medium"
                              >
                                <option value="">
                                  Belum Dikonfirmasi (Ikut Tahun Lahir)
                                </option>
                                {SIBLING_GRADE_OPTIONS.map((g) => (
                                  <option key={g} value={g}>
                                    {g}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Catatan Singkat (Opsional)
                              </label>
                              <input
                                type="text"
                                value={sib.notes}
                                onChange={(e) =>
                                  handleUpdateSibling(idx, {
                                    notes: e.target.value,
                                  })
                                }
                                placeholder="Misal: Minat SMP IT asrama / tawarkan promo saudara"
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-teal-700"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {siblingsList.length < 10 && (
                      <button
                        type="button"
                        onClick={handleAddSibling}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-800 bg-white border border-sky-300 rounded-lg hover:bg-sky-50 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah Adik Lain</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
          </div>

          <div className="px-6 py-4 border-t border-slate-200 bg-white space-y-3 shrink-0">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 leading-relaxed">
                {error}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              {!editingApplicant && form.track !== 'internal_sma' ? (
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={syncToLeads}
                    onChange={(e) => setSyncToLeads(e.target.checked)}
                    className="w-4 h-4 text-teal-700 border-slate-300 rounded focus:ring-teal-600 cursor-pointer"
                  />
                  <span>Sinkronkan otomatis ke data Leads</span>
                </label>
              ) : (
                <div />
              )}
              <div className="flex items-center gap-3 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                >
                  {saving
                    ? 'Menyimpan...'
                    : editingApplicant
                      ? 'Simpan Perubahan'
                      : 'Simpan Pendaftar'}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
