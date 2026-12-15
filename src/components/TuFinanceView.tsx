import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { formatFirestoreErrorForUi } from '../firebase';
import {
  getApplicantAnnualFeeBasis,
  getUnitTariffsForYear,
  TuTariffConfig,
  UnitTariffs,
} from '../services/tuFinanceService';
import {
  AnnualFeePaymentEntry,
  Applicant,
  computeAnnualFeeSummary,
  DEFAULT_ACADEMIC_YEAR,
  DEFAULT_UANG_BANGUNAN_BASE,
  formatRupiah,
  INTERNAL_DISCOUNT_SCHEME_LABELS,
  INTERNAL_DISCOUNT_SCHEME_OPTIONS,
  INTERNAL_FIXED_DISCOUNT_AMOUNT,
  InternalDiscountScheme,
  isAnakKaryawanPromoName,
  normalizeAnnualFeeAmount,
  normalizeAnnualFeePayments,
  normalizeInternalDiscountScheme,
  parsePromoNominalDiscount,
  PaymentStatus,
  TargetLevel,
} from '../types/psb';
import { PaymentStatusBadge, StatusLabel } from './StatusLabel';

const TU_OFFICER_STORAGE_KEY = 'psb_tu_officer_name_v1';

interface TuFinanceViewProps {
  applicants: Applicant[];
  activeYear: string;
  tuTariffs: TuTariffConfig;
  currentOperatorLabel: string;
  isCloudMode?: boolean;
  isAdmin?: boolean;
  isAdmisiDefault?: boolean;
  hasTuAccess?: boolean;
  onJoinWithTuPin?: (pin: string) => Promise<void>;
  onSaveTariffs: (
    academicYear: string,
    nextUnitTariffs: UnitTariffs
  ) => Promise<void> | void;
  onSaveAnnualPayments: (
    applicantId: string,
    payload: {
      annualFeePaidAmount: number;
      annualFeePayments: AnnualFeePaymentEntry[];
      paymentStatus: PaymentStatus;
      internalDiscountScheme?: InternalDiscountScheme;
      internalCustomDiscountAmount?: number;
    }
  ) => Promise<void>;
}

type TuListFilter = 'priority' | 'diterima' | 'progress' | 'all';

export function TuFinanceView({
  applicants,
  activeYear,
  tuTariffs,
  currentOperatorLabel,
  isCloudMode = false,
  isAdmin = false,
  isAdmisiDefault = false,
  hasTuAccess = true,
  onJoinWithTuPin,
  onSaveTariffs,
  onSaveAnnualPayments,
}: TuFinanceViewProps) {
  const effectiveYear =
    activeYear && activeYear !== 'ALL' ? activeYear : DEFAULT_ACADEMIC_YEAR;
  const activeUnitTariffs = useMemo(
    () => getUnitTariffsForYear(tuTariffs, activeYear),
    [tuTariffs, activeYear]
  );

  const [internalPutraInput, setInternalPutraInput] = useState<string>(
    String(activeUnitTariffs.internalPutra)
  );
  const [internalPutriInput, setInternalPutriInput] = useState<string>(
    String(activeUnitTariffs.internalPutri)
  );
  const [eksternalPutraInput, setEksternalPutraInput] = useState<string>(
    String(activeUnitTariffs.eksternalPutra)
  );
  const [eksternalPutriInput, setEksternalPutriInput] = useState<string>(
    String(activeUnitTariffs.eksternalPutri)
  );
  const [uangBangunanInput, setUangBangunanInput] = useState<string>(
    String(activeUnitTariffs.uangBangunanBase)
  );

  const [savingTariff, setSavingTariff] = useState(false);
  const [tariffSavedNotice, setTariffSavedNotice] = useState<string | null>(
    null
  );
  const [tariffError, setTariffError] = useState<string | null>(null);

  const [listFilter, setListFilter] = useState<TuListFilter>('priority');
  const [levelFilter, setLevelFilter] = useState<'ALL' | TargetLevel>('ALL');
  const [search, setSearch] = useState('');

  // Top & table synced horizontal scrollbars
  const topScrollRef = useRef<HTMLDivElement | null>(null);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);
  const tableElementRef = useRef<HTMLTableElement | null>(null);
  const syncingScrollRef = useRef<'top' | 'table' | null>(null);
  const [tableScrollWidth, setTableScrollWidth] = useState(1080);

  // Modal Input Pembayaran
  const [selectedApplicantId, setSelectedApplicantId] = useState<string | null>(
    null
  );
  const [internalSchemeInput, setInternalSchemeInput] =
    useState<InternalDiscountScheme>('none');
  const [internalCustomDiscountInput, setInternalCustomDiscountInput] =
    useState<string>('');
  const [schemeNotice, setSchemeNotice] = useState<string | null>(null);
  const [payAmountInput, setPayAmountInput] = useState<string>('');
  const [payDate, setPayDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [payNote, setPayNote] = useState<string>('');
  const [tuOfficerNameInput, setTuOfficerNameInput] = useState<string>(() => {
    try {
      return localStorage.getItem(TU_OFFICER_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [tuPinInput, setTuPinInput] = useState<string>('');
  const [verifyingTuPin, setVerifyingTuPin] = useState<boolean>(false);
  const [tuPinError, setTuPinError] = useState<string | null>(null);
  const [cicilanModalOpen, setCicilanModalOpen] = useState<boolean>(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  useEffect(() => {
    setInternalPutraInput(String(activeUnitTariffs.internalPutra));
    setInternalPutriInput(String(activeUnitTariffs.internalPutri));
    setEksternalPutraInput(String(activeUnitTariffs.eksternalPutra));
    setEksternalPutriInput(String(activeUnitTariffs.eksternalPutri));
    setUangBangunanInput(String(activeUnitTariffs.uangBangunanBase));
  }, [
    activeUnitTariffs.internalPutra,
    activeUnitTariffs.internalPutri,
    activeUnitTariffs.eksternalPutra,
    activeUnitTariffs.eksternalPutri,
    activeUnitTariffs.uangBangunanBase,
    activeYear,
  ]);

  const parsedInternalPutra =
    internalPutraInput.trim() === ''
      ? 0
      : normalizeAnnualFeeAmount(Number(internalPutraInput));
  const parsedInternalPutri =
    internalPutriInput.trim() === ''
      ? 0
      : normalizeAnnualFeeAmount(Number(internalPutriInput));
  const parsedEksternalPutra =
    eksternalPutraInput.trim() === ''
      ? 0
      : normalizeAnnualFeeAmount(Number(eksternalPutraInput));
  const parsedEksternalPutri =
    eksternalPutriInput.trim() === ''
      ? 0
      : normalizeAnnualFeeAmount(Number(eksternalPutriInput));
  const parsedUangBangunan =
    uangBangunanInput.trim() === ''
      ? 0
      : normalizeAnnualFeeAmount(Number(uangBangunanInput));

  const handleSaveTariffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTariffError(null);
    setTariffSavedNotice(null);

    if (
      internalPutraInput.trim() === '' ||
      internalPutriInput.trim() === '' ||
      eksternalPutraInput.trim() === '' ||
      eksternalPutriInput.trim() === '' ||
      uangBangunanInput.trim() === ''
    ) {
      setTariffError(
        'Seluruh kolom tarif dasar Internal, Eksternal (Ikhwan & Akhwat), dan Dasar Uang Bangunan wajib diisi.'
      );
      return;
    }

    setSavingTariff(true);
    try {
      await onSaveTariffs(activeYear, {
        internalPutra: parsedInternalPutra,
        internalPutri: parsedInternalPutri,
        eksternalPutra: parsedEksternalPutra,
        eksternalPutri: parsedEksternalPutri,
        uangBangunanBase: parsedUangBangunan,
      });
      setTariffSavedNotice(
        activeYear === 'ALL'
          ? 'Tarif dasar Internal & Eksternal berhasil disimpan.'
          : `Tarif dasar Internal & Eksternal TA ${activeYear} berhasil disimpan.`
      );
    } catch (err) {
      setTariffError(
        formatFirestoreErrorForUi(err, 'Gagal menyimpan tarif dasar TU.')
      );
    } finally {
      setSavingTariff(false);
    }
  };

  // Enrich applicants with annual fee summary
  const enrichedApplicants = useMemo(() => {
    return applicants
      .filter((a) => a.status !== 'mengundurkan_diri')
      .map((applicant) => {
        const basis = getApplicantAnnualFeeBasis(tuTariffs, {
          track: applicant.track,
          gender: applicant.gender,
          academicYear: applicant.academicYear || effectiveYear,
        });
        const summary = computeAnnualFeeSummary(
          applicant,
          basis.baseTariff,
          basis.uangBangunanBase
        );
        return {
          applicant,
          tariffLabel: basis.tariffLabel,
          summary,
        };
      });
  }, [applicants, tuTariffs, effectiveYear]);

  const priorityCount = useMemo(
    () =>
      enrichedApplicants.filter(
        ({ applicant, summary }) =>
          applicant.status === 'diterima' ||
          applicant.paymentStatus === 'lunas_pendaftaran' ||
          applicant.paymentStatus === 'cicilan_daftar_ulang' ||
          applicant.paymentStatus === 'lunas_daftar_ulang' ||
          summary.paidAmount > 0
      ).length,
    [enrichedApplicants]
  );

  const diterimaCount = useMemo(
    () =>
      enrichedApplicants.filter(
        ({ applicant }) => applicant.status === 'diterima'
      ).length,
    [enrichedApplicants]
  );

  const inProgressOrPaidCount = useMemo(
    () =>
      enrichedApplicants.filter(
        ({ applicant, summary }) =>
          applicant.paymentStatus === 'cicilan_daftar_ulang' ||
          applicant.paymentStatus === 'lunas_daftar_ulang' ||
          summary.paidAmount > 0
      ).length,
    [enrichedApplicants]
  );

  const filteredRows = useMemo(() => {
    return enrichedApplicants.filter(({ applicant, summary, tariffLabel }) => {
      if (listFilter === 'priority') {
        const isPriority =
          applicant.status === 'diterima' ||
          applicant.paymentStatus === 'lunas_pendaftaran' ||
          applicant.paymentStatus === 'cicilan_daftar_ulang' ||
          applicant.paymentStatus === 'lunas_daftar_ulang' ||
          summary.paidAmount > 0;
        if (!isPriority) return false;
      } else if (listFilter === 'diterima') {
        if (applicant.status !== 'diterima') return false;
      } else if (listFilter === 'progress') {
        const hasProgress =
          applicant.paymentStatus === 'cicilan_daftar_ulang' ||
          applicant.paymentStatus === 'lunas_daftar_ulang' ||
          summary.paidAmount > 0;
        if (!hasProgress) return false;
      }

      if (levelFilter !== 'ALL' && applicant.targetLevel !== levelFilter) {
        return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const internalSchemeLabel =
          applicant.track === 'internal_sma'
            ? INTERNAL_DISCOUNT_SCHEME_LABELS[summary.internalDiscountScheme]
            : '';
        const hay = [
          applicant.fullName,
          applicant.registrationCode,
          applicant.parentName,
          applicant.targetLevel,
          applicant.gender,
          tariffLabel,
          applicant.promoName,
          applicant.promoBenefit,
          internalSchemeLabel,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [enrichedApplicants, listFilter, levelFilter, search]);

  useEffect(() => {
    const el = tableElementRef.current;
    if (!el) return;
    const syncWidth = () => {
      setTableScrollWidth(el.scrollWidth);
    };
    syncWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    return undefined;
  }, [filteredRows.length, listFilter, levelFilter, search]);

  const handleTopScroll = () => {
    if (syncingScrollRef.current === 'table') {
      syncingScrollRef.current = null;
      return;
    }
    if (topScrollRef.current && tableScrollRef.current) {
      syncingScrollRef.current = 'top';
      tableScrollRef.current.scrollLeft = topScrollRef.current.scrollLeft;
    }
  };

  const handleTableScroll = () => {
    if (syncingScrollRef.current === 'top') {
      syncingScrollRef.current = null;
      return;
    }
    if (topScrollRef.current && tableScrollRef.current) {
      syncingScrollRef.current = 'table';
      topScrollRef.current.scrollLeft = tableScrollRef.current.scrollLeft;
    }
  };

  const nudgeHorizontalScroll = (delta: number) => {
    if (!tableScrollRef.current) return;
    tableScrollRef.current.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const isTuPriority = (
    applicant: Applicant,
    paidAmount: number
  ): boolean =>
    applicant.status === 'diterima' ||
    applicant.paymentStatus === 'lunas_pendaftaran' ||
    applicant.paymentStatus === 'cicilan_daftar_ulang' ||
    applicant.paymentStatus === 'lunas_daftar_ulang' ||
    paidAmount > 0;

  const isTuLunas = (applicant: Applicant, progressPct: number): boolean =>
    applicant.paymentStatus === 'lunas_daftar_ulang' || progressPct >= 100;

  const cicilanEntries = useMemo(() => {
    return enrichedApplicants
      .filter(
        ({ applicant, summary }) =>
          isTuPriority(applicant, summary.paidAmount) &&
          !isTuLunas(applicant, summary.progressPct)
      )
      .sort(
        (a, b) =>
          b.summary.progressPct - a.summary.progressPct ||
          a.applicant.fullName.localeCompare(b.applicant.fullName, 'id')
      );
  }, [enrichedApplicants]);

  const kpiStats = useMemo(() => {
    const lunasCount = enrichedApplicants.filter(
      ({ applicant, summary }) =>
        isTuPriority(applicant, summary.paidAmount) &&
        isTuLunas(applicant, summary.progressPct)
    ).length;
    const totalCollected = enrichedApplicants.reduce(
      (sum, { summary }) => sum + summary.paidAmount,
      0
    );
    return {
      totalEligible: priorityCount,
      lunasCount,
      cicilanCount: cicilanEntries.length,
      totalCollected,
    };
  }, [enrichedApplicants, priorityCount, cicilanEntries.length]);

  const selectedEntry = useMemo(
    () =>
      selectedApplicantId
        ? enrichedApplicants.find(
            ({ applicant }) => applicant.id === selectedApplicantId
          ) || null
        : null,
    [enrichedApplicants, selectedApplicantId]
  );

  const openPaymentModal = (applicant: Applicant) => {
    const existingScheme = normalizeInternalDiscountScheme(
      applicant.internalDiscountScheme
    );
    const autoNominalFromPromo =
      applicant.track === 'internal_sma' &&
      existingScheme === 'none' &&
      isAnakKaryawanPromoName(applicant.promoName)
        ? parsePromoNominalDiscount(applicant.promoBenefit, applicant.promoName)
        : 0;
    const effectiveInitialScheme =
      autoNominalFromPromo > 0 ? 'anak_karyawan' : existingScheme;

    setSelectedApplicantId(applicant.id);
    setInternalSchemeInput(effectiveInitialScheme);
    setInternalCustomDiscountInput(
      effectiveInitialScheme === 'anak_karyawan'
        ? applicant.internalCustomDiscountAmount !== undefined &&
          normalizeAnnualFeeAmount(applicant.internalCustomDiscountAmount) > 0
          ? String(normalizeAnnualFeeAmount(applicant.internalCustomDiscountAmount))
          : autoNominalFromPromo > 0
            ? String(autoNominalFromPromo)
            : ''
        : ''
    );
    setSchemeNotice(null);
    setPayAmountInput('');
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayNote('');
    setPaymentError(null);
  };

  const closePaymentModal = () => {
    setSelectedApplicantId(null);
    setInternalSchemeInput('none');
    setInternalCustomDiscountInput('');
    setSchemeNotice(null);
    setPayAmountInput('');
    setPayNote('');
    setPaymentError(null);
  };

  const isSelectedInternal =
    selectedEntry?.applicant.track === 'internal_sma';

  const numericCustomDiscountInput =
    isSelectedInternal &&
    internalSchemeInput === 'anak_karyawan' &&
    internalCustomDiscountInput.trim() !== ''
      ? normalizeAnnualFeeAmount(Number(internalCustomDiscountInput))
      : 0;

  const effectiveModalSummary = useMemo(() => {
    if (!selectedEntry) return null;
    if (selectedEntry.applicant.track !== 'internal_sma') {
      return selectedEntry.summary;
    }
    return computeAnnualFeeSummary(
      {
        ...selectedEntry.applicant,
        internalDiscountScheme: internalSchemeInput,
        internalCustomDiscountAmount: numericCustomDiscountInput,
      },
      selectedEntry.summary.baseTariff,
      selectedEntry.summary.uangBangunanBase
    );
  }, [selectedEntry, internalSchemeInput, numericCustomDiscountInput]);

  const hasInternalSchemeChanges = useMemo(() => {
    if (!selectedEntry || selectedEntry.applicant.track !== 'internal_sma') {
      return false;
    }
    const savedScheme = normalizeInternalDiscountScheme(
      selectedEntry.applicant.internalDiscountScheme
    );
    if (savedScheme !== internalSchemeInput) return true;
    if (internalSchemeInput === 'anak_karyawan') {
      const savedCustom = normalizeAnnualFeeAmount(
        selectedEntry.applicant.internalCustomDiscountAmount
      );
      return savedCustom !== numericCustomDiscountInput;
    }
    return false;
  }, [selectedEntry, internalSchemeInput, numericCustomDiscountInput]);

  const numericPayInput =
    payAmountInput.trim() === ''
      ? 0
      : normalizeAnnualFeeAmount(Number(payAmountInput));

  const previewSummary = useMemo(() => {
    if (!selectedEntry || !effectiveModalSummary) return null;
    const currentPayments = normalizeAnnualFeePayments(
      selectedEntry.applicant.annualFeePayments
    );
    const simulatedTotal = effectiveModalSummary.paidAmount + numericPayInput;
    const simulatedApplicant: Applicant = {
      ...selectedEntry.applicant,
      ...(selectedEntry.applicant.track === 'internal_sma'
        ? {
            internalDiscountScheme: internalSchemeInput,
            internalCustomDiscountAmount: numericCustomDiscountInput,
          }
        : {}),
      annualFeePaidAmount: simulatedTotal,
      annualFeePayments: currentPayments,
    };
    const nextSummary = computeAnnualFeeSummary(
      simulatedApplicant,
      effectiveModalSummary.baseTariff,
      effectiveModalSummary.uangBangunanBase
    );
    const nextStatus: PaymentStatus =
      effectiveModalSummary.baseTariff > 0
        ? nextSummary.netBill === 0 || nextSummary.progressPct >= 100
          ? 'lunas_daftar_ulang'
          : simulatedTotal > 0
            ? 'cicilan_daftar_ulang'
            : selectedEntry.applicant.paymentStatus
        : simulatedTotal > 0
          ? 'cicilan_daftar_ulang'
          : selectedEntry.applicant.paymentStatus;

    return {
      ...nextSummary,
      nextStatus,
    };
  }, [
    selectedEntry,
    effectiveModalSummary,
    numericPayInput,
    internalSchemeInput,
    numericCustomDiscountInput,
  ]);

  const handleSaveInternalSchemeOnly = async () => {
    if (!selectedEntry || selectedEntry.applicant.track !== 'internal_sma') {
      return;
    }
    setPaymentError(null);
    setSchemeNotice(null);

    if (
      internalSchemeInput === 'anak_karyawan' &&
      internalCustomDiscountInput.trim() === ''
    ) {
      setPaymentError(
        'Masukkan Nominal Potongan Khusus (Rp) untuk skema Anak Karyawan.'
      );
      return;
    }

    const existingPayments = normalizeAnnualFeePayments(
      selectedEntry.applicant.annualFeePayments
    );
    const currentPaid = selectedEntry.summary.paidAmount;
    const nextSummary = computeAnnualFeeSummary(
      {
        ...selectedEntry.applicant,
        internalDiscountScheme: internalSchemeInput,
        internalCustomDiscountAmount: numericCustomDiscountInput,
        annualFeePaidAmount: currentPaid,
        annualFeePayments: existingPayments,
      },
      selectedEntry.summary.baseTariff,
      selectedEntry.summary.uangBangunanBase
    );

    let nextStatus: PaymentStatus = selectedEntry.applicant.paymentStatus;
    if (selectedEntry.summary.baseTariff > 0) {
      if (nextSummary.netBill === 0 || nextSummary.progressPct >= 100) {
        nextStatus = 'lunas_daftar_ulang';
      } else if (currentPaid > 0) {
        nextStatus = 'cicilan_daftar_ulang';
      } else if (
        selectedEntry.applicant.paymentStatus === 'cicilan_daftar_ulang' ||
        selectedEntry.applicant.paymentStatus === 'lunas_daftar_ulang'
      ) {
        nextStatus = 'lunas_pendaftaran';
      }
    }

    setSavingPayment(true);
    try {
      await onSaveAnnualPayments(selectedEntry.applicant.id, {
        annualFeePaidAmount: currentPaid,
        annualFeePayments: existingPayments,
        paymentStatus: nextStatus,
        internalDiscountScheme: internalSchemeInput,
        internalCustomDiscountAmount: numericCustomDiscountInput,
      });
      setSchemeNotice('Skema potongan internal berhasil disimpan.');
    } catch (err) {
      setPaymentError(
        formatFirestoreErrorForUi(err, 'Gagal menyimpan skema potongan internal.')
      );
    } finally {
      setSavingPayment(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEntry || !effectiveModalSummary) return;
    setPaymentError(null);
    setSchemeNotice(null);

    if (effectiveModalSummary.baseTariff <= 0) {
      setPaymentError(
        `Tarif dasar ${selectedEntry.tariffLabel} masih Rp 0. Atur Tarif Dasar terlebih dahulu di bagian atas halaman agar persentase progres akurat.`
      );
      return;
    }

    if (
      selectedEntry.applicant.track === 'internal_sma' &&
      internalSchemeInput === 'anak_karyawan' &&
      internalCustomDiscountInput.trim() === ''
    ) {
      setPaymentError(
        'Masukkan Nominal Potongan Khusus (Rp) untuk skema Anak Karyawan.'
      );
      return;
    }

    if (isCloudMode && !hasTuAccess) {
      setPaymentError(
        'Hanya Tim TU terverifikasi PIN atau Admisi Default yang dapat mencatat pembayaran.'
      );
      return;
    }

    const cleanOfficerName = tuOfficerNameInput.trim();
    if (cleanOfficerName.length < 2) {
      setPaymentError(
        'Masukkan Nama Tim TU / Petugas Penginput minimal 2 karakter agar tercatat di riwayat pembayaran.'
      );
      return;
    }
    try {
      localStorage.setItem(
        TU_OFFICER_STORAGE_KEY,
        cleanOfficerName.slice(0, 120)
      );
    } catch {
      // ignore storage error
    }

    const canConfirmZeroNet =
      effectiveModalSummary.netBill === 0 && numericPayInput === 0;
    if (!canConfirmZeroNet && numericPayInput <= 0) {
      setPaymentError(
        'Masukkan nominal pembayaran masuk lebih dari Rp 0.'
      );
      return;
    }

    const existingPayments = normalizeAnnualFeePayments(
      selectedEntry.applicant.annualFeePayments
    );
    if (existingPayments.length >= 50) {
      setPaymentError(
        'Riwayat pembayaran santri sudah mencapai batas maksimal 50 entri.'
      );
      return;
    }

    const newEntry: AnnualFeePaymentEntry = {
      id: `tu_${Date.now().toString(36)}`,
      amount: numericPayInput,
      date: payDate || new Date().toISOString().slice(0, 10),
      note:
        payNote.trim() ||
        (previewSummary && previewSummary.progressPct >= 100
          ? 'Pelunasan Biaya Awal Tahun'
          : `Pembayaran Tahap ${existingPayments.length + 1}`),
      recordedBy: cleanOfficerName.slice(0, 150),
    };

    const nextPayments = [...existingPayments, newEntry];
    const nextTotalPaid = effectiveModalSummary.paidAmount + numericPayInput;

    const nextSummary = computeAnnualFeeSummary(
      {
        ...selectedEntry.applicant,
        ...(selectedEntry.applicant.track === 'internal_sma'
          ? {
              internalDiscountScheme: internalSchemeInput,
              internalCustomDiscountAmount: numericCustomDiscountInput,
            }
          : {}),
        annualFeePaidAmount: nextTotalPaid,
        annualFeePayments: nextPayments,
      },
      effectiveModalSummary.baseTariff,
      effectiveModalSummary.uangBangunanBase
    );

    const nextStatus: PaymentStatus =
      nextSummary.netBill === 0 || nextSummary.progressPct >= 100
        ? 'lunas_daftar_ulang'
        : 'cicilan_daftar_ulang';

    setSavingPayment(true);
    try {
      await onSaveAnnualPayments(selectedEntry.applicant.id, {
        annualFeePaidAmount: nextTotalPaid,
        annualFeePayments: nextPayments,
        paymentStatus: nextStatus,
        ...(selectedEntry.applicant.track === 'internal_sma'
          ? {
              internalDiscountScheme: internalSchemeInput,
              internalCustomDiscountAmount: numericCustomDiscountInput,
            }
          : {}),
      });
      setPayAmountInput('');
      setPayNote('');
      if (nextStatus === 'lunas_daftar_ulang') {
        closePaymentModal();
      }
    } catch (err) {
      setPaymentError(
        formatFirestoreErrorForUi(err, 'Gagal mencatat pembayaran TU.')
      );
    } finally {
      setSavingPayment(false);
    }
  };

  const handleRemovePaymentEntry = async (entryId: string) => {
    if (!selectedEntry) return;
    setPaymentError(null);
    const existingPayments = normalizeAnnualFeePayments(
      selectedEntry.applicant.annualFeePayments
    );
    const remainingPayments = existingPayments.filter((p) => p.id !== entryId);
    const nextTotalPaid = remainingPayments.reduce(
      (sum, p) => sum + normalizeAnnualFeeAmount(p.amount),
      0
    );

    const nextSummary = computeAnnualFeeSummary(
      {
        ...selectedEntry.applicant,
        annualFeePaidAmount: nextTotalPaid,
        annualFeePayments: remainingPayments,
      },
      selectedEntry.summary.baseTariff,
      selectedEntry.summary.uangBangunanBase
    );

    let nextStatus: PaymentStatus = selectedEntry.applicant.paymentStatus;
    if (nextTotalPaid === 0) {
      nextStatus =
        selectedEntry.applicant.track === 'internal_sma' ||
        selectedEntry.applicant.registrationFeeAmount > 0
          ? 'lunas_pendaftaran'
          : 'belum_bayar';
    } else if (
      selectedEntry.summary.baseTariff > 0 &&
      nextSummary.progressPct >= 100
    ) {
      nextStatus = 'lunas_daftar_ulang';
    } else {
      nextStatus = 'cicilan_daftar_ulang';
    }

    setSavingPayment(true);
    try {
      await onSaveAnnualPayments(selectedEntry.applicant.id, {
        annualFeePaidAmount: nextTotalPaid,
        annualFeePayments: remainingPayments,
        paymentStatus: nextStatus,
      });
    } catch (err) {
      setPaymentError(
        formatFirestoreErrorForUi(err, 'Gagal menghapus entri pembayaran.')
      );
    } finally {
      setSavingPayment(false);
    }
  };

  const hasMissingTariff =
    activeUnitTariffs.internalPutra === 0 ||
    activeUnitTariffs.internalPutri === 0 ||
    activeUnitTariffs.eksternalPutra === 0 ||
    activeUnitTariffs.eksternalPutri === 0;

  if (isCloudMode && !hasTuAccess) {
    return (
      <div className="max-w-2xl mx-auto py-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-5 shadow-sm">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                isAdmin && !isAdmisiDefault
                  ? 'bg-amber-50 border border-amber-200 text-amber-700'
                  : 'bg-teal-50 border border-teal-200 text-teal-700'
              }`}
            >
              {isAdmin && !isAdmisiDefault ? (
                <ShieldAlert className="w-5 h-5" />
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-slate-900">
                {isAdmin && !isAdmisiDefault
                  ? 'Akses Terbatas — Khusus Tim TU & Admisi Default'
                  : 'Masukkan PIN Khusus Tim TU (1x di Awal)'}
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                {isAdmin && !isAdmisiDefault
                  ? 'Fitur Keuangan Awal Tahun & Input Pembayaran hanya dapat diakses dan diinput oleh petugas Tim TU (terverifikasi PIN Khusus Tim TU) serta akun Admisi Default. Akun Admin terdaftar tidak memiliki akses input/keuangan TU.'
                  : 'Masukkan 1 Kode PIN Khusus Tim TU yang diberikan oleh Admisi Default untuk menampilkan fitur Keuangan Awal Tahun dan membuka akses Input Pembayaran.'}
              </p>
            </div>
          </div>

          {!isAdmin && onJoinWithTuPin && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setTuPinError(null);
                setVerifyingTuPin(true);
                try {
                  await onJoinWithTuPin(tuPinInput);
                  setTuPinInput('');
                } catch (err) {
                  setTuPinError(
                    err instanceof Error
                      ? err.message
                      : 'Kode PIN Tim TU tidak sesuai.'
                  );
                } finally {
                  setVerifyingTuPin(false);
                }
              }}
              className="space-y-3 pt-1"
            >
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={tuPinInput}
                  onChange={(e) => setTuPinInput(e.target.value)}
                  placeholder="Masukkan Kode PIN Khusus Tim TU..."
                  className="flex-1 min-w-[200px] px-3.5 py-2.5 text-sm font-mono font-bold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-teal-700 focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={verifyingTuPin || tuPinInput.trim().length < 4}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>
                    {verifyingTuPin ? 'Memverifikasi...' : 'Buka Keuangan TU'}
                  </span>
                </button>
              </div>
              {tuPinError && (
                <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                  {tuPinError}
                </div>
              )}
              <p className="text-[11px] text-slate-500">
                Cukup input 1x di awal. Setelah terverifikasi, akun Google Anda langsung terhubung ke fitur Keuangan Awal Tahun selama PIN belum diganti.
              </p>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Pengaturan Tarif Dasar (2 Kelompok: Internal & Eksternal, masing-masing Ikhwan & Akhwat) */}
      <form
        onSubmit={handleSaveTariffSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Pengaturan Tarif Dasar Biaya Awal Tahun
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeYear === 'ALL'
                ? 'Standar biaya full (sebelum dikurangi persentase promo) untuk jalur Internal & Eksternal'
                : `Khusus PSB TA ${activeYear} — isi biaya full sebelum potongan promo masing-masing`}
            </p>
          </div>
          <button
            type="submit"
            disabled={savingTariff}
            className="inline-flex items-center gap-2 px-4 py-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingTariff ? 'Menyimpan...' : 'Simpan Tarif Dasar'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Kartu 1: Tarif Dasar Internal (Ikhwan & Akhwat) */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                1. Tarif Dasar Internal (SMP IT → SMA IT)
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Biaya full awal tahun santri internal sebelum dikurangi skema potongan tunggal internal
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-800">
                  Ikhwan / Putra (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  max={500000000}
                  step={1}
                  value={internalPutraInput}
                  onChange={(e) => {
                    setInternalPutraInput(e.target.value);
                    setTariffSavedNotice(null);
                  }}
                  placeholder="Nominal Ikhwan"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
                <div className="text-[11px] text-slate-500 tabular-nums">
                  Terbaca:{' '}
                  <span className="font-semibold text-slate-700">
                    {formatRupiah(parsedInternalPutra)}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-800">
                  Akhwat / Putri (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  max={500000000}
                  step={1}
                  value={internalPutriInput}
                  onChange={(e) => {
                    setInternalPutriInput(e.target.value);
                    setTariffSavedNotice(null);
                  }}
                  placeholder="Nominal Akhwat"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
                <div className="text-[11px] text-slate-500 tabular-nums">
                  Terbaca:{' '}
                  <span className="font-semibold text-slate-700">
                    {formatRupiah(parsedInternalPutri)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Kartu 2: Tarif Dasar Eksternal (Ikhwan & Akhwat + Uang Bangunan 6 Juta) */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                2. Tarif Dasar Eksternal (SMP IT &amp; SMA IT)
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Biaya full sebelum promo · semua promo eksternal memotong persentase dari Uang Bangunan
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-800">
                  Ikhwan / Putra (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  max={500000000}
                  step={1}
                  value={eksternalPutraInput}
                  onChange={(e) => {
                    setEksternalPutraInput(e.target.value);
                    setTariffSavedNotice(null);
                  }}
                  placeholder="Nominal Ikhwan"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
                <div className="text-[11px] text-slate-500 tabular-nums">
                  Terbaca:{' '}
                  <span className="font-semibold text-slate-700">
                    {formatRupiah(parsedEksternalPutra)}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-800">
                  Akhwat / Putri (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  max={500000000}
                  step={1}
                  value={eksternalPutriInput}
                  onChange={(e) => {
                    setEksternalPutriInput(e.target.value);
                    setTariffSavedNotice(null);
                  }}
                  placeholder="Nominal Akhwat"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
                <div className="text-[11px] text-slate-500 tabular-nums">
                  Terbaca:{' '}
                  <span className="font-semibold text-slate-700">
                    {formatRupiah(parsedEksternalPutri)}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <label className="block text-xs font-semibold text-slate-700">
                  Komponen Uang Bangunan Awal (Dasar Potongan Promo Eksternal)
                </label>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  Contoh promo 60% = potongan{' '}
                  <span className="font-semibold text-teal-800">
                    {formatRupiah(Math.round(parsedUangBangunan * 0.6))}
                  </span>{' '}
                  dari {formatRupiah(parsedUangBangunan)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  type="number"
                  min={0}
                  max={500000000}
                  step={1}
                  value={uangBangunanInput}
                  onChange={(e) => {
                    setUangBangunanInput(e.target.value);
                    setTariffSavedNotice(null);
                  }}
                  aria-label="Nominal Uang Bangunan Awal"
                  className="w-36 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
                {parsedUangBangunan !== DEFAULT_UANG_BANGUNAN_BASE && (
                  <button
                    type="button"
                    onClick={() => {
                      setUangBangunanInput(String(DEFAULT_UANG_BANGUNAN_BASE));
                      setTariffSavedNotice(null);
                    }}
                    title="Kembalikan ke Rp 6.000.000"
                    className="p-1.5 text-slate-500 hover:text-teal-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {hasMissingTariff && (
          <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              Sebagian tarif dasar Internal atau Eksternal (Ikhwan / Akhwat) masih Rp 0. Lengkapi nominal biaya full lalu klik{' '}
              <span className="font-semibold">Simpan Tarif Dasar</span> agar tagihan bersih dan persentase progres pembayaran otomatis terhitung.
            </span>
          </div>
        )}

        {tariffError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
            {tariffError}
          </div>
        )}

        {tariffSavedNotice && (
          <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{tariffSavedNotice}</span>
          </div>
        )}
      </form>

      {/* Ringkasan KPI Keuangan TU */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Siap Tagihan TU
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
            {kpiStats.totalEligible}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Lulus seleksi / lunas daftar
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Lunas Daftar Ulang
          </div>
          <div className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
            {kpiStats.lunasCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Progres pembayaran 100%
          </div>
        </div>

        <div className="bg-white border border-slate-200 hover:border-sky-300 rounded-xl p-4 transition-colors">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-medium text-slate-500">
              Sedang Proses Cicilan
            </div>
            <button
              type="button"
              onClick={() => setCicilanModalOpen(true)}
              className="text-[11px] font-semibold text-sky-700 hover:text-sky-900 hover:underline cursor-pointer shrink-0"
            >
              Lihat daftar
            </button>
          </div>
          <button
            type="button"
            onClick={() => setCicilanModalOpen(true)}
            title="Klik untuk melihat daftar nama & persentase cicilan santri"
            className="mt-1 inline-flex items-baseline gap-1.5 text-2xl font-bold text-sky-700 hover:text-sky-900 font-mono tabular-nums cursor-pointer rounded px-1.5 -ml-1.5 hover:bg-sky-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 transition-colors"
          >
            <span>{kpiStats.cicilanCount}</span>
          </button>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Belum lunas daftar ulang (&lt;100%) · klik angka untuk lihat nama
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Total Dana Awal Tahun Masuk
          </div>
          <div className="text-lg sm:text-xl font-bold text-slate-900 font-mono tabular-nums mt-1 truncate">
            {formatRupiah(kpiStats.totalCollected)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Akumulasi seluruh cicilan TU
          </div>
        </div>
      </div>

      {/* Filter Bar Daftar Tagihan Santri */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {(
              [
                {
                  id: 'priority',
                  label: `Lulus / Lunas Daftar (${priorityCount})`,
                },
                { id: 'diterima', label: `Lulus Seleksi (${diterimaCount})` },
                {
                  id: 'progress',
                  label: `Cicilan & Lunas (${inProgressOrPaidCount})`,
                },
                {
                  id: 'all',
                  label: `Semua Aktif (${enrichedApplicants.length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setListFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  listFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, kode, promo..."
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['ALL', 'SMP IT', 'SMA IT'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter(lvl)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    levelFilter === lvl
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lvl === 'ALL' ? 'Semua Jenjang' : lvl}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Daftar Tagihan Santri */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
          <h3 className="text-sm font-bold text-slate-900">
            Daftar Tagihan Biaya Awal Tahun Santri
          </h3>
          <span className="text-xs text-slate-500 tabular-nums">
            Menampilkan {filteredRows.length} santri
          </span>
        </div>

        {filteredRows.length === 0 ? (
          <div className="p-10 text-center space-y-1.5">
            <div className="text-sm font-semibold text-slate-800">
              Belum ada santri yang sesuai filter ini
            </div>
            <p className="text-xs text-slate-500">
              Ubah kata kunci pencarian atau pilih tab &ldquo;Semua Aktif&rdquo; untuk melihat seluruh pendaftar.
            </p>
          </div>
        ) : (
          <div>
            {/* Top Table Scroll Bar & Quick Navigation */}
            <div className="px-4 py-2 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-600 tabular-nums">
                Geser samping langsung dari sini
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => nudgeHorizontalScroll(-280)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Geser Kiri</span>
                </button>
                <button
                  type="button"
                  onClick={() => nudgeHorizontalScroll(280)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Geser Kanan</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div
              ref={topScrollRef}
              onScroll={handleTopScroll}
              className="overflow-x-auto overflow-y-hidden border-b border-slate-200 bg-slate-50/50"
              aria-label="Penggeser samping tabel tagihan santri"
            >
              <div
                style={{ width: Math.max(tableScrollWidth, 960), height: 1 }}
              />
            </div>

            <div
              ref={tableScrollRef}
              onScroll={handleTableScroll}
              className="overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            >
              <table
                ref={tableElementRef}
                className="w-full text-left border-separate border-spacing-0"
              >
                <thead className="bg-slate-50">
                  <tr className="text-xs font-semibold text-slate-600">
                    <th className="sticky left-0 z-20 bg-slate-50 py-3 px-4 border-b border-slate-200 border-r border-r-slate-200 whitespace-nowrap min-w-[190px] max-w-[220px]">
                      Santri &amp; Status PSB
                    </th>
                    <th className="py-3 px-4 border-b border-slate-200 whitespace-nowrap">
                      Jenjang &amp; Kategori Tarif
                    </th>
                    <th className="py-3 px-4 border-b border-slate-200 whitespace-nowrap">
                      Promo Digunakan
                    </th>
                    <th className="py-3 px-4 border-b border-slate-200 whitespace-nowrap text-right">
                      Tagihan Bersih
                    </th>
                    <th className="py-3 px-4 border-b border-slate-200 whitespace-nowrap text-right">
                      Total Masuk &amp; Sisa
                    </th>
                    <th className="py-3 px-4 border-b border-slate-200 whitespace-nowrap min-w-[200px]">
                      Progres &amp; Status TU
                    </th>
                    <th className="py-3 px-4 border-b border-slate-200 whitespace-nowrap text-right">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="text-sm [&_td]:border-b [&_td]:border-slate-100">
                  {filteredRows.map(({ applicant, tariffLabel, summary }) => (
                    <tr key={applicant.id} className="group hover:bg-slate-50/70">
                      <td className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 py-3.5 px-4 align-top min-w-[190px] max-w-[220px] border-r border-r-slate-200">
                        <div className="font-semibold text-slate-900">
                          {applicant.fullName}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5">
                          <span className="text-xs text-slate-500 font-mono tabular-nums">
                            {applicant.registrationCode}
                          </span>
                          <span className="text-slate-300">·</span>
                          <StatusLabel status={applicant.status} />
                        </div>
                      </td>

                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      <div className="text-xs font-semibold text-slate-900">
                        {applicant.targetLevel}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {tariffLabel}
                        {activeYear === 'ALL' ? ` · TA ${applicant.academicYear}` : ''}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top max-w-[260px]">
                      {summary.isExternalTrack ? (
                        <>
                          <div className="text-xs font-semibold text-teal-800">
                            {applicant.promoName || 'Reguler / Tanpa Promo'}
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                            {applicant.promoBenefit || 'Tanpa potongan'}
                            {summary.discountPct > 0
                              ? ` (${summary.discountPct}% dari UB ${formatRupiah(summary.uangBangunanBase)})`
                              : summary.hasNominalPromoDiscount
                                ? ` (Potongan otomatis -${formatRupiah(summary.discountAmount)})`
                                : ''}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="text-xs font-semibold text-teal-800">
                            {INTERNAL_DISCOUNT_SCHEME_LABELS[summary.internalDiscountScheme]}
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                            {summary.internalDiscountScheme === 'none'
                              ? 'Skema Internal · Potongan Rp 0'
                              : summary.internalDiscountScheme === 'anak_karyawan'
                                ? summary.hasNominalPromoDiscount
                                  ? `Potongan Khusus ${formatRupiah(summary.discountAmount)} (Otomatis dari Detail Promo)`
                                  : `Potongan Khusus ${formatRupiah(summary.discountAmount)} (Anti Double Promo)`
                                : `Potongan Tetap ${formatRupiah(INTERNAL_FIXED_DISCOUNT_AMOUNT)} (Anti Double Promo)`}
                          </div>
                        </>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                      {summary.tariffConfigured ? (
                        <>
                          <div className="text-xs font-bold font-mono tabular-nums text-slate-900">
                            {formatRupiah(summary.netBill)}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                            Full {formatRupiah(summary.baseTariff)}
                            {summary.discountAmount > 0
                              ? ` - ${formatRupiah(summary.discountAmount)}`
                              : ''}
                          </div>
                        </>
                      ) : (
                        <span className="text-xs text-amber-700 font-medium">
                          Tarif belum diatur
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                      <div className="text-xs font-semibold font-mono tabular-nums text-emerald-700">
                        {formatRupiah(summary.paidAmount)}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                        {summary.tariffConfigured
                          ? `Sisa: ${formatRupiah(summary.remainingAmount)}`
                          : `${(applicant.annualFeePayments || []).length} transaksi`}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <PaymentStatusBadge status={applicant.paymentStatus} />
                          <span className="text-xs font-bold font-mono tabular-nums text-emerald-700">
                            {summary.progressPct}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 rounded-full transition-all"
                            style={{ width: `${summary.progressPct}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openPaymentModal(applicant)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Banknote className="w-3.5 h-3.5" />
                        <span>Input Pembayaran</span>
                      </button>
                    </td>
                  </tr>
                ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modal Input Cicilan & Pelunasan TU */}
      {selectedEntry && effectiveModalSummary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Input Pembayaran Biaya Awal Tahun
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedEntry.applicant.fullName} ·{' '}
                  {selectedEntry.applicant.registrationCode} ·{' '}
                  {selectedEntry.applicant.targetLevel} ({selectedEntry.tariffLabel})
                </p>
              </div>
              <button
                type="button"
                onClick={closePaymentModal}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                aria-label="Tutup modal pembayaran"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleRecordPayment}
              className="flex flex-col flex-1 min-h-0"
            >
              <div className="p-6 overflow-y-auto space-y-5 flex-1">
                {/* Pilihan Tunggal Skema Potongan Internal (khusus jalur Internal SMP IT -> SMA IT) */}
                {!effectiveModalSummary.isExternalTrack && (
                  <div className="p-4 rounded-xl bg-teal-50/50 border border-teal-200 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          Skema Potongan Khusus Internal (SMP IT → SMA IT)
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          Hanya boleh memilih satu skema (aturan anti double promo &amp; tanpa diskon promo %).
                        </p>
                      </div>
                      {hasInternalSchemeChanges && (
                        <button
                          type="button"
                          disabled={savingPayment}
                          onClick={handleSaveInternalSchemeOnly}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-teal-800 bg-white border border-teal-300 rounded-lg hover:bg-teal-50 disabled:opacity-50 cursor-pointer shrink-0"
                        >
                          <Save className="w-3 h-3" />
                          <span>Simpan Skema Saja</span>
                        </button>
                      )}
                    </div>

                    <div
                      role="radiogroup"
                      aria-label="Pilihan Tunggal Skema Potongan Internal"
                      className="space-y-2"
                    >
                      {INTERNAL_DISCOUNT_SCHEME_OPTIONS.map((option) => {
                        const isSelected = internalSchemeInput === option.id;
                        return (
                          <label
                            key={option.id}
                            className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-white border-teal-700 ring-1 ring-teal-700/20'
                                : 'bg-white/70 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <input
                              type="radio"
                              name="internalDiscountScheme"
                              value={option.id}
                              checked={isSelected}
                              onChange={() => {
                                setInternalSchemeInput(option.id);
                                if (option.id !== 'anak_karyawan') {
                                  setInternalCustomDiscountInput('');
                                }
                                setSchemeNotice(null);
                                setPaymentError(null);
                              }}
                              className="mt-0.5 text-teal-700 focus:ring-teal-700 cursor-pointer"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-slate-900">
                                  {option.label}
                                </span>
                                <span className="font-mono tabular-nums text-[11px] font-semibold text-teal-800 shrink-0">
                                  {option.id === 'none'
                                    ? 'Rp 0'
                                    : option.id === 'anak_karyawan'
                                      ? numericCustomDiscountInput > 0
                                        ? `-${formatRupiah(numericCustomDiscountInput)}`
                                        : 'Manual (Rp)'
                                      : `-${formatRupiah(INTERNAL_FIXED_DISCOUNT_AMOUNT)}`}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                {option.description}
                              </p>
                            </div>
                          </label>
                        );
                      })}
                    </div>

                    {internalSchemeInput === 'anak_karyawan' && (
                      <div className="pt-1 space-y-1">
                        <label className="block text-xs font-semibold text-slate-800">
                          Nominal Potongan Khusus (Rp) *
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={500000000}
                          step={1}
                          value={internalCustomDiscountInput}
                          onChange={(e) => {
                            setInternalCustomDiscountInput(e.target.value);
                            setSchemeNotice(null);
                            setPaymentError(null);
                          }}
                          placeholder="Masukkan nominal potongan khusus anak karyawan"
                          className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-teal-300 rounded-lg focus:outline-none focus:border-teal-700"
                          required
                        />
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          Terbaca: {formatRupiah(numericCustomDiscountInput)} (tidak digabung dengan potongan Rp 1 jt atau diskon %)
                        </p>
                      </div>
                    )}

                    {schemeNotice && (
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{schemeNotice}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Ringkasan Tagihan Santri */}
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600">
                      Tarif Dasar Full ({selectedEntry.tariffLabel})
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {formatRupiah(effectiveModalSummary.baseTariff)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600">
                      {effectiveModalSummary.isExternalTrack
                        ? effectiveModalSummary.hasNominalPromoDiscount
                          ? `Promo: ${selectedEntry.applicant.promoName} (Potongan nominal otomatis)`
                          : `Promo: ${selectedEntry.applicant.promoName} (${effectiveModalSummary.discountPct}% × UB ${formatRupiah(effectiveModalSummary.uangBangunanBase)})`
                        : `Potongan Internal: ${INTERNAL_DISCOUNT_SCHEME_LABELS[effectiveModalSummary.internalDiscountScheme]}`}
                    </span>
                    <span className="font-mono tabular-nums font-medium text-teal-700">
                      -{formatRupiah(effectiveModalSummary.discountAmount)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">
                      Total Tagihan Bersih
                    </span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {formatRupiah(effectiveModalSummary.netBill)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600">Total Sudah Dibayar</span>
                    <span className="font-mono tabular-nums font-semibold text-emerald-700">
                      {formatRupiah(effectiveModalSummary.paidAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">
                      Sisa Tagihan
                    </span>
                    <span className="font-mono tabular-nums font-bold text-red-700">
                      {formatRupiah(effectiveModalSummary.remainingAmount)}
                    </span>
                  </div>
                </div>

                {/* Form Tambah Pembayaran Masuk */}
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-semibold text-slate-800">
                        Nama Tim TU / Petugas Penginput *
                      </label>
                      {currentOperatorLabel &&
                        tuOfficerNameInput.trim() !== currentOperatorLabel && (
                          <button
                            type="button"
                            onClick={() =>
                              setTuOfficerNameInput(currentOperatorLabel)
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer"
                          >
                            <UserCheck className="w-3 h-3" />
                            <span>Gunakan: {currentOperatorLabel}</span>
                          </button>
                        )}
                    </div>
                    <input
                      type="text"
                      value={tuOfficerNameInput}
                      onChange={(e) => {
                        setTuOfficerNameInput(e.target.value);
                        setPaymentError(null);
                      }}
                      placeholder="Ketik nama petugas TU (misal: Ustzh. Hana / Bendahara TU)"
                      minLength={2}
                      maxLength={120}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                      required
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Nama penginput akan tersimpan permanen di riwayat pembayaran santri ini.
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-semibold text-slate-800">
                        Nominal Pembayaran Masuk (Rp) *
                      </label>
                      {effectiveModalSummary.remainingAmount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPayAmountInput(
                              String(effectiveModalSummary.remainingAmount)
                            )
                          }
                          className="text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer tabular-nums"
                        >
                          Isi Sisa ({formatRupiah(effectiveModalSummary.remainingAmount)})
                        </button>
                      )}
                    </div>
                    <input
                      type="number"
                      min={effectiveModalSummary.netBill === 0 ? 0 : 1}
                      max={500000000}
                      step={1}
                      value={payAmountInput}
                      onChange={(e) => setPayAmountInput(e.target.value)}
                      placeholder="Masukkan nominal uang masuk, misal: 1500000"
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                      required
                    />
                    <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                      Terbaca: {formatRupiah(numericPayInput)}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Tanggal Pembayaran
                      </label>
                      <input
                        type="date"
                        value={payDate}
                        onChange={(e) => setPayDate(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Keterangan (Opsional)
                      </label>
                      <input
                        type="text"
                        value={payNote}
                        onChange={(e) => setPayNote(e.target.value)}
                        placeholder="Contoh: Cicilan 1 · Transfer BSI"
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                      />
                    </div>
                  </div>
                </div>

                {/* Live Preview Progres Baru */}
                {previewSummary && effectiveModalSummary.baseTariff > 0 && (
                  <div className="p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-emerald-900">
                        Estimasi Progres Setelah Disimpan
                      </span>
                      <span className="font-mono tabular-nums font-bold text-emerald-800">
                        {previewSummary.progressPct}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-emerald-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all"
                        style={{ width: `${previewSummary.progressPct}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-900 tabular-nums">
                      <span>
                        Total Terbayar Baru: {formatRupiah(previewSummary.paidAmount)}
                      </span>
                      <PaymentStatusBadge status={previewSummary.nextStatus} />
                    </div>
                  </div>
                )}

                {/* Riwayat Pembayaran Bertahap */}
                {(selectedEntry.applicant.annualFeePayments || []).length > 0 && (
                  <div className="pt-2 border-t border-slate-200 space-y-2">
                    <div className="text-xs font-bold text-slate-800">
                      Riwayat Cicilan / Pembayaran Masuk
                    </div>
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                      {(selectedEntry.applicant.annualFeePayments || []).map(
                        (entry) => (
                          <div
                            key={entry.id}
                            className="px-3 py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-slate-800 truncate">
                                {entry.note || 'Pembayaran Biaya Awal Tahun'}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                                <span>{entry.date || '-'}</span>
                                <span>·</span>
                                <span className="font-semibold text-teal-800 bg-teal-50 border border-teal-200/80 px-1.5 py-0.5 rounded">
                                  Diinput oleh: {entry.recordedBy || 'Tim TU'}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0">
                              <span className="font-mono tabular-nums font-semibold text-slate-900">
                                {formatRupiah(entry.amount)}
                              </span>
                              <button
                                type="button"
                                disabled={savingPayment}
                                onClick={() => handleRemovePaymentEntry(entry.id)}
                                title="Hapus entri pembayaran ini"
                                className="p-1 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="px-6 py-4 border-t border-slate-200 bg-white space-y-3 shrink-0">
                {paymentError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                    {paymentError}
                  </div>
                )}
                <div className="flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={closePaymentModal}
                    className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    Tutup
                  </button>
                  <button
                    type="submit"
                    disabled={savingPayment}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {savingPayment ? 'Menyimpan...' : 'Simpan Pembayaran'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Popup Ringkas Daftar Santri Sedang Proses Cicilan */}
      {cicilanModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          onClick={() => setCicilanModalOpen(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Daftar Santri Sedang Proses Cicilan
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {cicilanEntries.length} santri belum lunas daftar ulang
                  (&lt;100%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCicilanModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                aria-label="Tutup daftar proses cicilan"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1">
              {cicilanEntries.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  Semua santri siap tagihan sudah lunas daftar ulang (100%).
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {cicilanEntries.map(
                    ({ applicant, tariffLabel, summary }, index) => (
                      <div
                        key={applicant.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                              {index + 1}.
                            </span>
                            <span className="text-xs font-semibold text-slate-900 truncate">
                              {applicant.fullName}
                            </span>
                            <span className="text-[11px] text-slate-500 shrink-0">
                              · {applicant.targetLevel} ({tariffLabel})
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-sky-600 rounded-full transition-all"
                              style={{ width: `${summary.progressPct}%` }}
                            />
                          </div>
                        </div>

                        <span className="text-xs font-bold font-mono tabular-nums text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-md shrink-0">
                          {summary.progressPct}%
                        </span>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/60 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setCicilanModalOpen(false)}
                className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
