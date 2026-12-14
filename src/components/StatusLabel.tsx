import {
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  HelpCircle,
  UserX,
} from 'lucide-react';
import {
  getRaguDefinition,
  LEAD_CATEGORY_LABELS,
  LEAD_FOLLOWUP_LABELS,
  LeadCategory,
  LeadFollowUpStatus,
  PAYMENT_STATUS_LABELS,
  PaymentStatus,
  RegistrationStatus,
  RegistrationTrack,
  STATUS_LABELS,
} from '../types/psb';

export function StatusLabel({
  status,
  track,
}: {
  status: RegistrationStatus;
  track?: RegistrationTrack;
}) {
  const config: Record<
    RegistrationStatus,
    { textColor: string; Icon: typeof FileCheck2 }
  > = {
    mendaftar: { textColor: 'text-teal-700', Icon: FileCheck2 },
    ragu: { textColor: 'text-amber-700', Icon: HelpCircle },
    tes_seleksi: { textColor: 'text-blue-700', Icon: ClipboardCheck },
    diterima: { textColor: 'text-emerald-700', Icon: CheckCircle2 },
    mengundurkan_diri: { textColor: 'text-red-700', Icon: UserX },
  };

  const { textColor, Icon } = config[status];
  const tooltip = status === 'ragu' ? getRaguDefinition(track) : undefined;
  return (
    <span
      title={tooltip}
      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${textColor} ${tooltip ? 'cursor-help' : ''}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{STATUS_LABELS[status]}</span>
    </span>
  );
}

export const PAYMENT_STATUS_BADGE_STYLES: Record<PaymentStatus, string> = {
  belum_bayar: 'bg-red-50 text-red-700 border-red-200',
  lunas_pendaftaran: 'bg-teal-50 text-teal-800 border-teal-200',
  cicilan_daftar_ulang: 'bg-sky-50 text-sky-800 border-sky-200',
  lunas_daftar_ulang: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold border rounded-md whitespace-nowrap ${PAYMENT_STATUS_BADGE_STYLES[status]}`}
    >
      {PAYMENT_STATUS_LABELS[status]}
    </span>
  );
}

export function LeadCategoryText({ category }: { category: LeadCategory }) {
  const colorMap: Record<LeadCategory, string> = {
    kontak_baru: 'text-teal-800',
    kontak_lama_bertanya: 'text-amber-800',
    wali_santri_mendaftar_kembali: 'text-blue-800',
  };

  return (
    <span className={`text-xs font-semibold ${colorMap[category]}`}>
      {LEAD_CATEGORY_LABELS[category]}
    </span>
  );
}

export function LeadFollowUpText({ status }: { status: LeadFollowUpStatus }) {
  const colorMap: Record<LeadFollowUpStatus, string> = {
    sudah_diinfo: 'text-blue-700',
    berminat: 'text-teal-700',
    dikonversi: 'text-emerald-700',
    tidak_lanjut: 'text-red-700',
  };

  return (
    <span className={`text-xs font-medium whitespace-nowrap ${colorMap[status] || 'text-slate-700'}`}>
      {LEAD_FOLLOWUP_LABELS[status] || status}
    </span>
  );
}
