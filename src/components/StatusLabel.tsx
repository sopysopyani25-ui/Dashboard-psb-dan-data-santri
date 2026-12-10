import {
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  HelpCircle,
  UserX,
} from 'lucide-react';
import {
  LEAD_CATEGORY_LABELS,
  LEAD_FOLLOWUP_LABELS,
  LeadCategory,
  LeadFollowUpStatus,
  RegistrationStatus,
  STATUS_LABELS,
} from '../types/psb';

export function StatusLabel({ status }: { status: RegistrationStatus }) {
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
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${textColor}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{STATUS_LABELS[status]}</span>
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
    baru_masuk: 'text-slate-700',
    sedang_follow_up: 'text-blue-700',
    berminat: 'text-teal-700',
    dikonversi: 'text-emerald-700',
    tidak_lanjut: 'text-red-700',
  };

  return (
    <span className={`text-xs font-medium whitespace-nowrap ${colorMap[status]}`}>
      {LEAD_FOLLOWUP_LABELS[status]}
    </span>
  );
}
