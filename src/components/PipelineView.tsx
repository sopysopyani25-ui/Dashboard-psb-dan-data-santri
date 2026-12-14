import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Edit3,
  FileCheck2,
  HelpCircle,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  Search,
  UserX,
} from 'lucide-react';
import { formatFirestoreErrorForUi } from '../firebase';
import {
  Applicant,
  computeReRegistrationDocsProgress,
  formatRupiah,
  getApplicantKkSiblingStatus,
  getRaguDefinition,
  getReRegistrationDocItems,
  normalizeApplicantSiblings,
  PAYMENT_STATUS_LABELS,
  RAGU_DEFINITION_EKSTERNAL,
  RAGU_DEFINITION_INTERNAL,
  RegistrationStatus,
  RegistrationTrack,
  REREGISTRATION_DOC_ITEMS,
  ReRegistrationDocKey,
  ReRegistrationDocs,
  ReRegistrationDocsProgress,
  STATUS_LABELS,
  TRACK_LABELS,
} from '../types/psb';
import { estimateSiblingPsbProjection } from '../types/santri';

interface PipelineViewProps {
  applicants: Applicant[];
  onChangeStatus: (applicant: Applicant) => void;
  onEdit: (applicant: Applicant) => void;
  onUpdateReRegistrationDocs?: (
    applicantId: string,
    docs: ReRegistrationDocs
  ) => Promise<void>;
}

type TrackFilterOption = 'ALL' | RegistrationTrack;
type PaymentFilterOption =
  | 'ALL'
  | 'lunas_pendaftaran'
  | 'belum_lunas_awal_tahun'
  | 'lunas_semua';
type DocFilterOption = 'ALL' | 'COMPLETE' | 'INCOMPLETE';

const STATUS_BADGE_CONFIG: Record<
  RegistrationStatus,
  { badgeClass: string; Icon: typeof FileCheck2 }
> = {
  mendaftar: {
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
    Icon: FileCheck2,
  },
  ragu: {
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: HelpCircle,
  },
  tes_seleksi: {
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    Icon: ClipboardCheck,
  },
  diterima: {
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Icon: CheckCircle2,
  },
  mengundurkan_diri: {
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    Icon: UserX,
  },
};

function StatusBadge({
  status,
  track,
}: {
  status: RegistrationStatus;
  track?: RegistrationTrack;
}) {
  const { badgeClass, Icon } = STATUS_BADGE_CONFIG[status];
  const tooltip = status === 'ragu' ? getRaguDefinition(track) : undefined;
  return (
    <span
      title={tooltip}
      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold border rounded-md whitespace-nowrap ${badgeClass} ${tooltip ? 'cursor-help' : ''}`}
    >
      <Icon className="w-3 h-3 shrink-0" />
      <span>{STATUS_LABELS[status]}</span>
    </span>
  );
}

function normalizeWhatsappNumber(rawPhone: string): string | null {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (digits.length < 8) return null;
  if (digits.startsWith('620')) {
    return `62${digits.slice(3)}`;
  }
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

function getRegistrationFeeSummaryText(item: Applicant): string {
  if (item.track === 'internal_sma') {
    return 'Gratis (Jalur Internal)';
  }
  if (item.paymentStatus === 'belum_bayar') {
    return `Belum Bayar (${formatRupiah(item.registrationFeeAmount)})`;
  }
  return `Lunas (${formatRupiah(item.registrationFeeAmount)})`;
}

function getAnnualPaymentBadge(item: Applicant): {
  label: string;
  badgeClass: string;
} {
  if (item.paymentStatus === 'lunas_daftar_ulang') {
    return {
      label: 'Awal Tahun: Lunas',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  }
  if (item.paymentStatus === 'cicilan_daftar_ulang') {
    return {
      label: 'Awal Tahun: Cicilan',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  return {
    label: 'Awal Tahun: Belum Lunas',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
  };
}

function buildWhatsappUrl(
  item: Applicant,
  docProgress: ReRegistrationDocsProgress
): string | null {
  const waNumber = normalizeWhatsappNumber(item.parentPhone);
  if (!waNumber) return null;

  const greetingName = item.parentName?.trim()
    ? `Bapak/Ibu ${item.parentName.trim()}`
    : 'Bapak/Ibu Wali Santri';

  const lines: string[] = [
    `Assalamu'alaikum warahmatullahi wabarakatuh ${greetingName},`,
    '',
    `Kami dari Panitia PSB SMP IT - SMA IT Ummul Quro Tasikmalaya menginformasikan perkembangan pendaftaran ananda:`,
    `• Nama Santri: ${item.fullName}`,
    `• Kode Pendaftaran: ${item.registrationCode}`,
    `• Jenjang Tujuan: ${item.targetLevel} (${TRACK_LABELS[item.track]})`,
    `• Status Pendaftaran: ${STATUS_LABELS[item.status]}`,
    '',
    `*Informasi Pembayaran:*`,
    `• Biaya Pendaftaran: ${getRegistrationFeeSummaryText(item)}`,
    `• Biaya Awal Tahun: ${PAYMENT_STATUS_LABELS[item.paymentStatus]}`,
  ];

  if (item.status === 'diterima' || docProgress.checkedCount > 0) {
    lines.push('');
    lines.push(
      `*Kelengkapan Berkas Daftar Ulang (${docProgress.checkedCount}/${docProgress.totalCount}):*`
    );
    if (docProgress.isComplete) {
      lines.push('Alhamdulillah, seluruh berkas daftar ulang sudah lengkap.');
    } else {
      lines.push(
        `Mohon bantuannya untuk melengkapi berkas yang belum masuk: ${docProgress.missingLabels.join(', ')}.`
      );
    }
  }

  lines.push('');
  lines.push(
    'Terima kasih atas perhatian dan kerja samanya. Wassalamu\'alaikum warahmatullahi wabarakatuh.'
  );

  return `https://wa.me/${waNumber}?text=${encodeURIComponent(lines.join('\n'))}`;
}

const ALLOWED_FIRESTORE_APPLICANT_KEYS = new Set([
  'academicYear',
  'registrationCode',
  'fullName',
  'gender',
  'track',
  'targetLevel',
  'originClass',
  'domicileCity',
  'domicileProvince',
  'domicileAddress',
  'originSchoolLevel',
  'originSchoolName',
  'promoName',
  'promoBenefit',
  'infoSource',
  'infoSourceDetail',
  'parentName',
  'parentPhone',
  'status',
  'statusCategoryReason',
  'statusReason',
  'selectionSchedule',
  'paymentStatus',
  'registrationFeeAmount',
  'annualFeePaidAmount',
  'annualFeePayments',
  'internalDiscountScheme',
  'internalCustomDiscountAmount',
  'reRegistrationDocs',
  'hasNoYoungerSibling',
  'youngerSiblings',
  'followUpNotes',
  'linkedLeadId',
  'registrationDate',
  'createdBy',
  'createdByEmail',
  'createdAt',
  'updatedAt',
]);

const VALID_ORIGIN_SCHOOL_LEVELS = new Set([
  'SD / MI',
  'SMP IT (Internal)',
  'SMP / MTs (Eksternal)',
  'PKBM / Lainnya',
]);

function diagnoseApplicantRuleViolation(item: Applicant): string[] {
  const issues: string[] = [];
  const rawRecord = item as unknown as Record<string, unknown>;

  const extraKeys = Object.keys(rawRecord).filter(
    (k) => k !== 'id' && !ALLOWED_FIRESTORE_APPLICANT_KEYS.has(k)
  );
  if (extraKeys.length > 0) {
    issues.push(`kolom lama tidak dikenal (${extraKeys.join(', ')})`);
  }

  if (!/^\d{4}\/\d{4}$/.test((item.academicYear || '').trim())) {
    issues.push(`Tahun Ajaran ("${item.academicYear || '-'}") harus format YYYY/YYYY`);
  }

  const code = (item.registrationCode || '').trim();
  if (code.length < 3 || code.length > 32 || !/^[A-Z0-9-]+$/.test(code)) {
    issues.push(
      `Kode Pendaftaran ("${item.registrationCode || '-'}") harus huruf kapital, angka, atau tanda hubung tanpa spasi`
    );
  }

  const fullNameLen = (item.fullName || '').trim().length;
  if (fullNameLen < 2 || fullNameLen > 120) {
    issues.push('Nama Lengkap harus 2-120 karakter');
  }

  if (item.gender !== 'Putra' && item.gender !== 'Putri') {
    issues.push(`Jenis Kelamin ("${String(item.gender)}") harus Putra atau Putri`);
  }

  const trackLevelValid =
    (item.track === 'internal_sma' && item.targetLevel === 'SMA IT') ||
    (item.track === 'eksternal_smp' && item.targetLevel === 'SMP IT') ||
    (item.track === 'eksternal_sma' && item.targetLevel === 'SMA IT');
  if (!trackLevelValid) {
    issues.push(
      `Jalur ("${String(item.track)}") dan Jenjang Tujuan ("${String(item.targetLevel)}") tidak cocok`
    );
  }

  if (!VALID_ORIGIN_SCHOOL_LEVELS.has(item.originSchoolLevel)) {
    issues.push(
      `Jenjang Sekolah Asal ("${String(item.originSchoolLevel || '-')}") tidak sesuai standar`
    );
  }

  const phone = (item.parentPhone || '').trim();
  if (
    phone.length < 6 ||
    phone.length > 25 ||
    !/^[0-9+\-\s()]+$/.test(phone)
  ) {
    issues.push(
      `No. HP Wali ("${item.parentPhone || '-'}") minimal 6 karakter dan hanya boleh angka/+/spasi/-`
    );
  }

  const cityLen = (item.domicileCity || '').trim().length;
  if (cityLen < 2 || cityLen > 80) {
    issues.push('Kota/Kabupaten Domisili harus 2-80 karakter');
  }

  const provLen = (item.domicileProvince || '').trim().length;
  if (provLen < 2 || provLen > 80) {
    issues.push('Provinsi Domisili harus 2-80 karakter');
  }

  if ((item.domicileAddress || '').length > 250) {
    issues.push('Alamat Domisili melebihi 250 karakter');
  }

  const schoolLen = (item.originSchoolName || '').trim().length;
  if (schoolLen < 2 || schoolLen > 120) {
    issues.push('Nama Sekolah Asal harus 2-120 karakter');
  }

  const promoLen = (item.promoName || '').trim().length;
  if (promoLen < 2 || promoLen > 100) {
    issues.push('Nama Promo harus 2-100 karakter');
  }

  if ((item.promoBenefit || '').length > 150) {
    issues.push('Keterangan Promo melebihi 150 karakter');
  }

  const infoLen = (item.infoSource || '').trim().length;
  if (infoLen < 2 || infoLen > 80) {
    issues.push('Sumber Informasi harus 2-80 karakter');
  }

  const parentLen = (item.parentName || '').trim().length;
  if (parentLen < 2 || parentLen > 120) {
    issues.push('Nama Orang Tua/Wali harus 2-120 karakter');
  }

  if (
    (item.status === 'ragu' || item.status === 'mengundurkan_diri') &&
    ((item.statusReason || '').trim().length < 3 ||
      (item.statusReason || '').length > 500)
  ) {
    issues.push('Alasan status ragu/mengundurkan diri harus 3-500 karakter');
  }

  const regDate = (item.registrationDate || '').trim();
  if (regDate !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(regDate)) {
    issues.push(`Format Tanggal Pendaftaran ("${regDate}") harus YYYY-MM-DD`);
  }

  if (
    Array.isArray(item.annualFeePayments) &&
    item.annualFeePayments.length > 0
  ) {
    const first = item.annualFeePayments[0] as unknown as Record<string, unknown>;
    const validFirst =
      first &&
      typeof first === 'object' &&
      typeof first.id === 'string' &&
      first.id.length >= 1 &&
      typeof first.amount === 'number' &&
      typeof first.date === 'string' &&
      typeof first.note === 'string' &&
      typeof first.recordedBy === 'string';
    if (!validFirst) {
      issues.push('Struktur riwayat cicilan TU tidak lengkap');
    }
  }

  if (
    typeof item.createdBy !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(item.createdBy)
  ) {
    issues.push('ID pembuat data (createdBy) tidak valid');
  }

  if (!item.createdAt) {
    issues.push('Timestamp createdAt pada dokumen lama kosong');
  }

  return issues;
}

function formatDocSaveErrorMessage(err: unknown, applicant: Applicant): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (
    raw.startsWith('Gagal ') ||
    raw.startsWith('Akses akun ') ||
    raw.startsWith('Akun ini ')
  ) {
    return raw;
  }
  const lower = raw.toLowerCase();
  if (
    lower.includes('missing or insufficient permissions') ||
    lower.includes('permission-denied') ||
    lower.includes('permission_denied')
  ) {
    const fieldIssues = diagnoseApplicantRuleViolation(applicant);
    if (fieldIssues.length > 0) {
      return `Gagal menyimpan ceklis berkas untuk ${applicant.fullName}: ada kolom data lama yang belum memenuhi validasi Firestore (${fieldIssues.join('; ')}). Silakan klik "Edit Data" pada kartu ${applicant.fullName}, perbaiki kolom tersebut, lalu simpan.`;
    }
  }
  return formatFirestoreErrorForUi(
    err,
    'Gagal menyimpan progres berkas daftar ulang.'
  );
}

function getShortTrackBadgeLabel(item: Applicant): string {
  if (item.track === 'internal_sma') return 'SMA IT (Internal)';
  if (item.track === 'eksternal_smp') return 'SMP IT';
  return 'SMA IT (Eksternal)';
}

export function PipelineView({
  applicants,
  onChangeStatus,
  onEdit,
  onUpdateReRegistrationDocs,
}: PipelineViewProps) {
  const [selectedStatus, setSelectedStatus] = useState<'ALL' | RegistrationStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [trackFilter, setTrackFilter] = useState<TrackFilterOption>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilterOption>('ALL');
  const [docFilter, setDocFilter] = useState<DocFilterOption>('ALL');
  const [expandedDocsMap, setExpandedDocsMap] = useState<Record<string, boolean>>({});
  const [expandedDetailsMap, setExpandedDetailsMap] = useState<Record<string, boolean>>({});
  const [savingDocApplicantId, setSavingDocApplicantId] = useState<string | null>(null);
  const [docSaveError, setDocSaveError] = useState<string | null>(null);
  const [docSaveErrorApplicantId, setDocSaveErrorApplicantId] = useState<string | null>(null);

  const totalDocsCount =
    trackFilter === 'internal_sma'
      ? getReRegistrationDocItems('internal_sma').length
      : REREGISTRATION_DOC_ITEMS.length;

  const stages: RegistrationStatus[] = [
    'mendaftar',
    'ragu',
    'tes_seleksi',
    'diterima',
    'mengundurkan_diri',
  ];

  const visibleStages =
    trackFilter === 'internal_sma'
      ? stages.filter((st) => st !== 'tes_seleksi')
      : stages;

  const countsByStatus = useMemo(() => {
    const map: Record<RegistrationStatus, number> = {
      mendaftar: 0,
      ragu: 0,
      tes_seleksi: 0,
      diterima: 0,
      mengundurkan_diri: 0,
    };
    applicants.forEach((a) => {
      if (trackFilter !== 'ALL' && a.track !== trackFilter) return;
      map[a.status] += 1;
    });
    return map;
  }, [applicants, trackFilter]);

  const docSummaryForDiterima = useMemo(() => {
    let totalDiterima = 0;
    let completeCount = 0;
    let incompleteCount = 0;
    applicants.forEach((a) => {
      if (trackFilter !== 'ALL' && a.track !== trackFilter) return;
      if (a.status !== 'diterima') return;
      totalDiterima += 1;
      const prog = computeReRegistrationDocsProgress(
        a.reRegistrationDocs,
        a.track
      );
      if (prog.isComplete) completeCount += 1;
      else incompleteCount += 1;
    });
    return { totalDiterima, completeCount, incompleteCount };
  }, [applicants, trackFilter]);

  const hasActiveFilter =
    searchQuery.trim() !== '' ||
    selectedStatus !== 'ALL' ||
    trackFilter !== 'ALL' ||
    paymentFilter !== 'ALL' ||
    docFilter !== 'ALL';

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedStatus('ALL');
    setTrackFilter('ALL');
    setPaymentFilter('ALL');
    setDocFilter('ALL');
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applicants.filter((a) => {
      if (selectedStatus !== 'ALL' && a.status !== selectedStatus) return false;
      if (trackFilter !== 'ALL' && a.track !== trackFilter) return false;

      if (paymentFilter === 'lunas_pendaftaran') {
        if (a.paymentStatus !== 'lunas_pendaftaran') return false;
      } else if (paymentFilter === 'belum_lunas_awal_tahun') {
        if (a.paymentStatus === 'lunas_daftar_ulang') return false;
      } else if (paymentFilter === 'lunas_semua') {
        if (a.paymentStatus !== 'lunas_daftar_ulang') return false;
      }

      if (docFilter !== 'ALL') {
        if (a.status !== 'diterima') return false;
        const prog = computeReRegistrationDocsProgress(
          a.reRegistrationDocs,
          a.track
        );
        if (docFilter === 'COMPLETE' && !prog.isComplete) return false;
        if (docFilter === 'INCOMPLETE' && prog.isComplete) return false;
      }

      if (q) {
        const matchName = (a.fullName || '').toLowerCase().includes(q);
        const matchCode = (a.registrationCode || '').toLowerCase().includes(q);
        const matchSchool = (a.originSchoolName || '').toLowerCase().includes(q);
        if (!matchName && !matchCode && !matchSchool) return false;
      }

      return true;
    });
  }, [applicants, selectedStatus, trackFilter, paymentFilter, docFilter, searchQuery]);

  const toggleDocPanel = (id: string) => {
    setExpandedDocsMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleDetailsPanel = (id: string) => {
    setExpandedDetailsMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleToggleSingleDoc = async (
    applicant: Applicant,
    key: ReRegistrationDocKey
  ) => {
    if (!onUpdateReRegistrationDocs) return;
    const current = computeReRegistrationDocsProgress(
      applicant.reRegistrationDocs,
      applicant.track
    ).docs;
    const nextDocs: ReRegistrationDocs = {
      ...current,
      [key]: !current[key],
    };
    setDocSaveError(null);
    setDocSaveErrorApplicantId(null);
    setSavingDocApplicantId(applicant.id);
    try {
      await onUpdateReRegistrationDocs(applicant.id, nextDocs);
    } catch (err) {
      setDocSaveError(formatDocSaveErrorMessage(err, applicant));
      setDocSaveErrorApplicantId(applicant.id);
    } finally {
      setSavingDocApplicantId(null);
    }
  };

  const handleSetAllDocs = async (applicant: Applicant, checked: boolean) => {
    if (!onUpdateReRegistrationDocs) return;
    const current = computeReRegistrationDocsProgress(
      applicant.reRegistrationDocs,
      applicant.track
    ).docs;
    const nextDocs: ReRegistrationDocs = { ...current };
    for (const docItem of getReRegistrationDocItems(applicant.track)) {
      nextDocs[docItem.key] = checked;
    }
    setDocSaveError(null);
    setDocSaveErrorApplicantId(null);
    setSavingDocApplicantId(applicant.id);
    try {
      await onUpdateReRegistrationDocs(applicant.id, nextDocs);
    } catch (err) {
      setDocSaveError(formatDocSaveErrorMessage(err, applicant));
      setDocSaveErrorApplicantId(applicant.id);
    } finally {
      setSavingDocApplicantId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Stage Selector Cards */}
      <div
        className={`grid grid-cols-2 sm:grid-cols-3 ${
          visibleStages.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-5'
        } gap-3`}
      >
        {visibleStages.map((stage) => {
          const active = selectedStatus === stage;
          const activeTrackForTooltip =
            trackFilter === 'ALL' ? undefined : trackFilter;
          const raguNote =
            stage === 'ragu'
              ? trackFilter === 'internal_sma'
                ? RAGU_DEFINITION_INTERNAL
                : trackFilter === 'ALL'
                  ? 'Internal: belum daftar lanjut & belum mundur · Eksternal: baru mendaftar saja'
                  : RAGU_DEFINITION_EKSTERNAL
              : null;
          return (
            <button
              key={stage}
              type="button"
              title={stage === 'ragu' ? getRaguDefinition(activeTrackForTooltip) : undefined}
              onClick={() => {
                const next = selectedStatus === stage ? 'ALL' : stage;
                setSelectedStatus(next);
                if (next !== 'ALL' && next !== 'diterima') {
                  setDocFilter('ALL');
                }
              }}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-teal-50/80 border-teal-700'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <StatusBadge status={stage} track={activeTrackForTooltip} />
              <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2.5">
                {countsByStatus[stage]}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {active ? 'Klik untuk tampilkan semua' : 'Klik untuk filter tahap'}
              </div>
              {raguNote && (
                <div className="text-[10.5px] text-amber-800 mt-1.5 leading-snug">
                  {raguNote}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Ringkasan Berkas Daftar Ulang Santri Diterima */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
            <FileCheck2 className="w-4 h-4 text-teal-700" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900">
              {trackFilter === 'ALL'
                ? 'Rekap Berkas Daftar Ulang Santri Diterima (Int 3 · Eks 7 Berkas)'
                : `Rekap Berkas Daftar Ulang Santri Diterima (${totalDocsCount} Berkas Wajib)`}
            </div>
            <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
              <span className="font-semibold text-emerald-700">
                {docSummaryForDiterima.completeCount} lengkap
                {trackFilter !== 'ALL' ? ` (${totalDocsCount}/${totalDocsCount})` : ''}
              </span>{' '}
              ·{' '}
              <span className="font-semibold text-amber-700">
                {docSummaryForDiterima.incompleteCount} belum lengkap
              </span>{' '}
              <span className="text-slate-400">
                (dari {docSummaryForDiterima.totalDiterima} santri diterima)
              </span>
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-500">
          {trackFilter === 'internal_sma' ? (
            <span>
              Wajib Internal: <span className="font-semibold text-slate-700">MOU, KK, KTP Kedua Orangtua</span>
            </span>
          ) : (
            <span>
              Internal: <span className="font-semibold text-slate-700">3 berkas (MOU, KK, KTP Ortu)</span> · Eksternal:{' '}
              <span className="font-semibold text-slate-700">7 berkas</span>
            </span>
          )}
        </div>
      </div>

      {/* Bilah Pencarian & Filter Cepat (Satu Baris Rapi) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 items-end">
          {/* Search Box */}
          <div className="xl:col-span-4">
            <label
              htmlFor="pipeline-search-input"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Cari Pendaftar
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="pipeline-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nama pendaftar, kode (PSB-...), atau asal sekolah..."
                className="w-full h-10 pl-9 pr-3 text-sm bg-slate-50/70 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-700"
              />
            </div>
          </div>

          {/* Dropdown Filter Jenjang/Jalur */}
          <div className="xl:col-span-2">
            <label
              htmlFor="pipeline-track-filter"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Jenjang / Jalur
            </label>
            <select
              id="pipeline-track-filter"
              value={trackFilter}
              onChange={(e) => {
                const next = e.target.value as TrackFilterOption;
                setTrackFilter(next);
                if (next === 'internal_sma' && selectedStatus === 'tes_seleksi') {
                  setSelectedStatus('ALL');
                }
              }}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-teal-700 cursor-pointer"
            >
              <option value="ALL">Semua</option>
              <option value="internal_sma">Internal</option>
              <option value="eksternal_smp">Eksternal SMP</option>
              <option value="eksternal_sma">Eksternal SMA</option>
            </select>
          </div>

          {/* Dropdown Filter Status Pembayaran */}
          <div className="xl:col-span-3">
            <label
              htmlFor="pipeline-payment-filter"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Status Pembayaran
            </label>
            <select
              id="pipeline-payment-filter"
              value={paymentFilter}
              onChange={(e) =>
                setPaymentFilter(e.target.value as PaymentFilterOption)
              }
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-teal-700 cursor-pointer"
            >
              <option value="ALL">Semua</option>
              <option value="lunas_pendaftaran">Lunas Pendaftaran</option>
              <option value="belum_lunas_awal_tahun">
                Belum Lunas Awal Tahun
              </option>
              <option value="lunas_semua">Lunas Semua</option>
            </select>
          </div>

          {/* Dropdown Filter Kelengkapan Berkas */}
          <div className="xl:col-span-3">
            <label
              htmlFor="pipeline-doc-filter"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Kelengkapan Berkas
            </label>
            <select
              id="pipeline-doc-filter"
              value={docFilter}
              onChange={(e) => {
                const next = e.target.value as DocFilterOption;
                setDocFilter(next);
                if (next !== 'ALL') {
                  setSelectedStatus('diterima');
                }
              }}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-teal-700 cursor-pointer"
            >
              <option value="ALL">Semua</option>
              <option value="COMPLETE">
                {trackFilter === 'ALL'
                  ? 'Berkas Lengkap (100%)'
                  : `Berkas Lengkap (${totalDocsCount}/${totalDocsCount})`}
              </option>
              <option value="INCOMPLETE">Berkas Belum Lengkap</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="text-xs text-slate-600 tabular-nums">
            Menampilkan{' '}
            <span className="font-bold text-slate-900">{filtered.length}</span>{' '}
            pendaftar
            {selectedStatus !== 'ALL' && (
              <span className="text-slate-500">
                {' '}
                · Tahap: <strong className="text-slate-700">{STATUS_LABELS[selectedStatus]}</strong>
              </span>
            )}
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Filter</span>
            </button>
          )}
        </div>
      </div>

      {docSaveError && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 leading-relaxed">
          {docSaveError}
        </div>
      )}

      {/* Daftar Kartu Pendaftar (Spasi Lega + Grid 3 Kolom Desktop) */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <div className="text-sm font-semibold text-slate-800">
            Tidak ada pendaftar yang sesuai dengan filter saat ini.
          </div>
          <p className="text-xs text-slate-500">
            Coba ubah kata kunci pencarian atau tekan tombol Reset Filter untuk melihat seluruh data.
          </p>
          {hasActiveFilter && (
            <div className="pt-2">
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filter</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const docProgress = computeReRegistrationDocsProgress(
              item.reRegistrationDocs,
              item.track
            );
            const showDocsPanel =
              item.status === 'diterima' || docProgress.checkedCount > 0;
            const isDocsExpanded = Boolean(expandedDocsMap[item.id]);
            const isDetailsExpanded = Boolean(expandedDetailsMap[item.id]);
            const isSavingThisDoc = savingDocApplicantId === item.id;
            const annualBadge = getAnnualPaymentBadge(item);
            const waUrl = buildWhatsappUrl(item, docProgress);
            const kkSiblingStatus = getApplicantKkSiblingStatus(item);
            const applicantSiblings = normalizeApplicantSiblings(
              item.youngerSiblings
            ).filter((s) => s.name.length >= 2 && /^\d{4}$/.test(s.birthYear));

            const isRegPaid =
              item.track === 'internal_sma' || item.paymentStatus !== 'belum_bayar';
            const regBadgeLabel =
              item.track === 'internal_sma'
                ? 'Biaya Daftar: Gratis Internal'
                : isRegPaid
                  ? `Biaya Daftar: Lunas (${formatRupiah(item.registrationFeeAmount)})`
                  : `Biaya Daftar: Belum Bayar (${formatRupiah(item.registrationFeeAmount)})`;

            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 hover:border-slate-300 transition-colors space-y-4"
              >
                {/* 3-Column Desktop Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
                  {/* Kolom Kiri: Identitas Utama */}
                  <div className="lg:col-span-5 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900 leading-snug">
                        {item.fullName}
                      </h3>
                      <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-semibold bg-slate-100 text-slate-700 border border-slate-200 rounded-md tabular-nums">
                        {item.registrationCode}
                      </span>
                      <StatusBadge status={item.status} track={item.track} />
                      {kkSiblingStatus.needsCheck && (
                        <button
                          type="button"
                          onClick={() => onEdit(item)}
                          title="Berkas KK sudah dicentang namun data adik kandung belum dicek. Klik untuk input data adik atau tandai anak bungsu."
                          className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-300 rounded-md hover:bg-amber-100 transition-colors cursor-pointer"
                        >
                          ⚠️ Adik KK Belum Dicek
                        </button>
                      )}
                      {kkSiblingStatus.isDone && (
                        <button
                          type="button"
                          onClick={() => onEdit(item)}
                          title={
                            kkSiblingStatus.siblingCount > 0
                              ? `${kkSiblingStatus.siblingCount} adik kandung terdata dari KK`
                              : 'Ditandai tidak memiliki adik / anak bungsu'
                          }
                          className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-md hover:bg-emerald-100 transition-colors cursor-pointer"
                        >
                          ✅ Data Adik KK Selesai
                        </button>
                      )}
                    </div>

                    <p className="text-xs text-slate-500 leading-relaxed">
                      <span className="font-medium text-slate-700">
                        {getShortTrackBadgeLabel(item)}
                      </span>{' '}
                      • <span>{item.gender}</span> •{' '}
                      <span>{item.originSchoolName || '-'}</span>
                    </p>

                    {item.status === 'tes_seleksi' && item.selectionSchedule && (
                      <div className="inline-flex items-center gap-1.5 text-xs text-blue-700 font-medium pt-0.5">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span>Jadwal Seleksi: {item.selectionSchedule}</span>
                      </div>
                    )}

                    {(item.status === 'ragu' ||
                      item.status === 'mengundurkan_diri') && (
                      <div className="mt-1.5 p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                        <div className="text-xs font-semibold text-slate-800">
                          {item.status === 'ragu'
                            ? 'Alasan Ragu-ragu'
                            : 'Alasan Mengundurkan Diri'}
                          {item.statusCategoryReason
                            ? ` — ${item.statusCategoryReason}`
                            : ''}
                        </div>
                        {item.status === 'ragu' && (
                          <div className="text-[11px] text-amber-800 leading-snug">
                            {getRaguDefinition(item.track)}
                          </div>
                        )}
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {item.statusReason || 'Belum ada rincian alasan.'}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Kolom Tengah: Ringkasan Keuangan & Berkas (2 Baris Vertikal) */}
                  <div className="lg:col-span-4 min-w-0 space-y-3">
                    {/* Baris 1: Status Biaya Daftar & Biaya Awal Tahun */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 text-[11px] font-semibold border rounded-md tabular-nums whitespace-nowrap ${
                          isRegPaid
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-red-50 text-red-700 border-red-200'
                        }`}
                      >
                        {regBadgeLabel}
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-1 text-[11px] font-semibold border rounded-md whitespace-nowrap ${annualBadge.badgeClass}`}
                      >
                        {annualBadge.label}
                      </span>
                    </div>

                    {/* Baris 2: Progress Bar Berkas Daftar Ulang */}
                    {showDocsPanel ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-800">
                            Berkas Daftar Ulang
                          </span>
                          <span
                            className={`font-mono tabular-nums font-bold ${
                              docProgress.isComplete
                                ? 'text-emerald-700'
                                : 'text-teal-800'
                            }`}
                          >
                            ({docProgress.checkedCount}/{docProgress.totalCount} -{' '}
                            {docProgress.progressPct}%)
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              docProgress.isComplete
                                ? 'bg-emerald-600'
                                : 'bg-teal-600'
                            }`}
                            style={{ width: `${docProgress.progressPct}%` }}
                          />
                        </div>
                        {docProgress.isComplete ? (
                          <p className="text-[11px] font-medium text-emerald-700">
                            Semua {docProgress.totalCount} berkas daftar ulang sudah lengkap.
                          </p>
                        ) : (
                          <p className="text-[11px] font-medium text-red-600 leading-snug">
                            Belum masuk: {docProgress.missingLabels.join(', ')}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400">
                        Ceklis berkas daftar ulang aktif setelah status santri{' '}
                        <span className="font-medium text-slate-500">Diterima</span>.
                      </div>
                    )}
                  </div>

                  {/* Kolom Kanan: Aksi Cepat (Seragam 2x2 Grid) */}
                  <div className="lg:col-span-3 grid grid-cols-2 gap-2 shrink-0">
                    {showDocsPanel && onUpdateReRegistrationDocs ? (
                      <button
                        type="button"
                        onClick={() => toggleDocPanel(item.id)}
                        className={`h-9 inline-flex items-center justify-center gap-1.5 px-2.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                          isDocsExpanded
                            ? 'bg-teal-50 border-teal-700 text-teal-900'
                            : 'bg-white border-teal-300 text-teal-800 hover:bg-teal-50'
                        }`}
                      >
                        <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          Ceklis Berkas ({docProgress.checkedCount}/{docProgress.totalCount})
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        title="Ceklis berkas hanya aktif untuk santri Diterima"
                        className="h-9 inline-flex items-center justify-center gap-1.5 px-2.5 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed whitespace-nowrap"
                      >
                        <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                        <span>Ceklis Berkas</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onChangeStatus(item)}
                      className="h-9 inline-flex items-center justify-center gap-1.5 px-2.5 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                      <span>Perbarui Status</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onEdit(item)}
                      className="h-9 inline-flex items-center justify-center gap-1.5 px-2.5 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5 shrink-0" />
                      <span>Edit Data</span>
                    </button>

                    {waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Kirim pesan WhatsApp ke ${item.parentPhone}`}
                        className="h-9 inline-flex items-center justify-center gap-1.5 px-2.5 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>WhatsApp</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled
                        title="Nomor HP/WhatsApp wali belum tersedia"
                        className="h-9 inline-flex items-center justify-center gap-1.5 px-2.5 bg-slate-100 border border-slate-200 text-slate-400 text-xs font-semibold rounded-lg cursor-not-allowed whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>WhatsApp</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Expandable 7-Document Checklist */}
                {showDocsPanel && isDocsExpanded && onUpdateReRegistrationDocs && (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          Ceklis Kelengkapan Berkas Daftar Ulang — {item.fullName}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          Centang berkas yang sudah diserahkan ke Tim Admisi ·{' '}
                          {isSavingThisDoc
                            ? 'Menyimpan perubahan...'
                            : `${docProgress.checkedCount}/${docProgress.totalCount} lengkap (${docProgress.progressPct}%)`}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isSavingThisDoc}
                        onClick={() =>
                          handleSetAllDocs(item, !docProgress.isComplete)
                        }
                        className="px-2.5 py-1 text-[11px] font-semibold text-teal-800 bg-white border border-teal-200 rounded-md hover:bg-teal-50 disabled:opacity-60 cursor-pointer"
                      >
                        {docProgress.isComplete
                          ? 'Kosongkan Semua'
                          : `Centang Semua (${docProgress.totalCount}/${docProgress.totalCount})`}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {getReRegistrationDocItems(item.track).map((docItem) => {
                        const checked = docProgress.docs[docItem.key];
                        return (
                          <label
                            key={docItem.key}
                            className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'bg-emerald-50/70 border-emerald-300 text-slate-900 font-medium'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                            } ${isSavingThisDoc ? 'opacity-70 pointer-events-none' : ''}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isSavingThisDoc}
                              onChange={() =>
                                handleToggleSingleDoc(item, docItem.key)
                              }
                              className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600 cursor-pointer shrink-0"
                            />
                            <span className="leading-snug">{docItem.label}</span>
                          </label>
                        );
                      })}
                    </div>
                    {docSaveError && docSaveErrorApplicantId === item.id && (
                      <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 leading-relaxed break-words">
                        {docSaveError}
                      </div>
                    )}
                  </div>
                )}

                {/* Collapsible Detail Sekunder */}
                <div className="pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => toggleDetailsPanel(item.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-teal-800 transition-colors cursor-pointer"
                  >
                    <span>
                      {isDetailsExpanded
                        ? 'Tutup Detail Lainnya'
                        : 'Lihat Detail Lainnya'}
                    </span>
                    {isDetailsExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {isDetailsExpanded && (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs">
                      <div>
                        <div className="text-[11px] text-slate-500">Domisili</div>
                        <div className="font-medium text-slate-800 mt-0.5">
                          {item.domicileCity}, {item.domicileProvince}
                        </div>
                        {item.domicileAddress && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {item.domicileAddress}
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="text-[11px] text-slate-500">Program Promo</div>
                        <div className="font-medium text-slate-800 mt-0.5">
                          {item.promoName || '-'}
                        </div>
                        {item.promoBenefit && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {item.promoBenefit}
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="text-[11px] text-slate-500">
                          Wali Santri &amp; No. HP
                        </div>
                        <div className="font-medium text-slate-800 mt-0.5">
                          {item.parentName || '-'}
                        </div>
                        <div className="text-[11px] font-mono text-slate-600 mt-0.5 tabular-nums">
                          {item.parentPhone || 'Nomor HP belum diisi'}
                        </div>
                      </div>

                      <div>
                        <div className="text-[11px] text-slate-500">
                          Catatan Panitia &amp; Sumber Info
                        </div>
                        <div className="font-medium text-slate-800 mt-0.5">
                          {item.followUpNotes || 'Belum ada catatan panitia.'}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Sumber: {item.infoSource || '-'}
                          {item.infoSourceDetail ? ` (${item.infoSourceDetail})` : ''}
                        </div>
                      </div>

                      {(applicantSiblings.length > 0 || item.hasNoYoungerSibling) && (
                        <div className="sm:col-span-2 lg:col-span-4 pt-2 border-t border-slate-200/80">
                          <div className="text-[11px] font-semibold text-sky-900">
                            Data Adik Kandung (Berdasarkan KK)
                          </div>
                          {item.hasNoYoungerSibling ? (
                            <div className="text-[11px] text-emerald-700 font-medium mt-0.5">
                              ✅ Tidak memiliki adik / Anak bungsu
                            </div>
                          ) : (
                            <div className="mt-1.5 flex flex-wrap gap-2">
                              {applicantSiblings.map((sib) => {
                                const proj = estimateSiblingPsbProjection(sib.birthYear);
                                return (
                                  <div
                                    key={sib.id}
                                    className="px-2.5 py-1.5 bg-white border border-sky-200 rounded-md text-[11px]"
                                  >
                                    <span className="font-semibold text-slate-900">
                                      {sib.name}
                                    </span>
                                    {sib.gender && (
                                      <span className="text-slate-600"> ({sib.gender})</span>
                                    )}
                                    <span className="text-slate-500 font-mono">
                                      {' '}· Lahir {sib.birthYear}
                                    </span>
                                    {proj && (
                                      <span className="text-emerald-800 font-mono font-semibold">
                                        {' '}· {proj.smpBadgeLabel}
                                      </span>
                                    )}
                                    {sib.notes && (
                                      <span className="text-slate-500"> · {sib.notes}</span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
