import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  Applicant,
  ApplicantFormInput,
  DEFAULT_ACADEMIC_YEAR,
  DOUBT_REASON_CATEGORIES,
  Gender,
  INFO_SOURCE_OPTIONS,
  OriginSchoolLevel,
  PROMO_OPTIONS,
  RegistrationStatus,
  RegistrationTrack,
  STATUS_LABELS,
  WITHDRAWAL_REASON_CATEGORIES,
} from '../types/psb';
import { deriveTargetLevel, validateApplicantInput } from '../utils/validation';

interface ApplicantFormModalProps {
  open: boolean;
  editingApplicant: Applicant | null;
  initialValues?: Partial<ApplicantFormInput>;
  availableYears: string[];
  defaultAcademicYear: string;
  onClose: () => void;
  onSubmit: (data: ApplicantFormInput) => Promise<void>;
}

function getTrackCodePrefix(track: RegistrationTrack): string {
  if (track === 'internal_sma') return 'PSB-INT';
  if (track === 'eksternal_smp') return 'PSB-SMP';
  return 'PSB-SMA';
}

function buildDefaultForm(
  editing: Applicant | null,
  defaultAcademicYear: string,
  initial?: Partial<ApplicantFormInput>
): ApplicantFormInput {
  if (editing) {
    return {
      academicYear: editing.academicYear || DEFAULT_ACADEMIC_YEAR,
      registrationCode: editing.registrationCode,
      fullName: editing.fullName,
      gender: editing.gender,
      track: editing.track,
      targetLevel: editing.targetLevel,
      originClass: editing.originClass,
      domicileCity: editing.domicileCity,
      domicileProvince: editing.domicileProvince,
      domicileAddress: editing.domicileAddress,
      originSchoolLevel: editing.originSchoolLevel,
      originSchoolName: editing.originSchoolName,
      promoName: editing.promoName,
      promoBenefit: editing.promoBenefit,
      infoSource: editing.infoSource,
      parentName: editing.parentName,
      parentPhone: editing.parentPhone,
      status: editing.status,
      statusCategoryReason: editing.statusCategoryReason,
      statusReason: editing.statusReason,
      selectionSchedule: editing.selectionSchedule,
      followUpNotes: editing.followUpNotes,
      linkedLeadId: editing.linkedLeadId,
      registrationDate:
        editing.registrationDate ||
        (editing.createdAt
          ? editing.createdAt.toDate().toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10)),
    };
  }

  const track: RegistrationTrack = initial?.track || 'internal_sma';
  const targetLevel = deriveTargetLevel(track);
  const randomDigits = Math.floor(100 + Math.random() * 900);
  const prefix = getTrackCodePrefix(track);

  return {
    academicYear: initial?.academicYear || defaultAcademicYear,
    registrationCode: initial?.registrationCode || `${prefix}-${randomDigits}`,
    fullName: initial?.fullName || '',
    gender: initial?.gender || 'Putra',
    track,
    targetLevel,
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
          ? 'SD / MI'
          : 'SMP / MTs (Eksternal)'),
    originSchoolName:
      initial?.originSchoolName ||
      (track === 'internal_sma' ? 'SMP IT Pesantren (Internal)' : ''),
    promoName: initial?.promoName || 'Reguler / Tanpa Promo',
    promoBenefit:
      initial?.promoBenefit || 'Biaya Pendidikan Standar',
    infoSource:
      initial?.infoSource ||
      (track === 'internal_sma'
        ? 'Santri Internal Kelas IX'
        : 'Media Sosial (IG / TikTok / YouTube)'),
    parentName: initial?.parentName || '',
    parentPhone: initial?.parentPhone || '',
    status: initial?.status || 'mendaftar',
    statusCategoryReason: initial?.statusCategoryReason || '',
    statusReason: initial?.statusReason || '',
    selectionSchedule: initial?.selectionSchedule || '',
    followUpNotes: initial?.followUpNotes || '',
    linkedLeadId: initial?.linkedLeadId || '',
    registrationDate:
      initial?.registrationDate || new Date().toISOString().slice(0, 10),
  };
}

export function ApplicantFormModal({
  open,
  editingApplicant,
  initialValues,
  availableYears,
  defaultAcademicYear,
  onClose,
  onSubmit,
}: ApplicantFormModalProps) {
  const [form, setForm] = useState<ApplicantFormInput>(() =>
    buildDefaultForm(editingApplicant, defaultAcademicYear, initialValues)
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(
        buildDefaultForm(editingApplicant, defaultAcademicYear, initialValues)
      );
      setError(null);
    }
  }, [open, editingApplicant, defaultAcademicYear, initialValues]);

  if (!open) return null;

  const handleTrackChange = (track: RegistrationTrack) => {
    const targetLevel = deriveTargetLevel(track);
    const defaultOriginLevel: OriginSchoolLevel =
      track === 'internal_sma'
        ? 'SMP IT (Internal)'
        : track === 'eksternal_smp'
          ? 'SD / MI'
          : 'SMP / MTs (Eksternal)';

    setForm((prev) => {
      const nextPrefix = getTrackCodePrefix(track);
      const autoCodeMatch = prev.registrationCode.match(
        /^PSB-(INT|EKS|SMP|SMA)-([A-Z0-9-]+)$/
      );
      const nextRegistrationCode =
        !editingApplicant && autoCodeMatch
          ? `${nextPrefix}-${autoCodeMatch[2]}`
          : prev.registrationCode;

      return {
        ...prev,
        registrationCode: nextRegistrationCode,
        track,
        targetLevel,
        originSchoolLevel: defaultOriginLevel,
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
            ? 'SMP IT Pesantren (Internal)'
            : prev.originSchoolName.includes('(Internal)')
              ? ''
              : prev.originSchoolName,
        infoSource:
          track === 'internal_sma'
            ? 'Santri Internal Kelas IX'
            : prev.infoSource === 'Santri Internal Kelas IX'
              ? 'Media Sosial (IG / TikTok / YouTube)'
              : prev.infoSource,
        status:
          track === 'internal_sma' && prev.status === 'tes_seleksi'
            ? 'mendaftar'
            : prev.status,
        selectionSchedule:
          track === 'internal_sma' ? '' : prev.selectionSchedule,
      };
    });
  };

  const handlePromoSelect = (promoName: string) => {
    const matched = PROMO_OPTIONS.find((p) => p.name === promoName);
    setForm((prev) => ({
      ...prev,
      promoName,
      promoBenefit: matched ? matched.benefit : prev.promoBenefit,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateApplicantInput(form);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(form);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data pendaftar.');
    } finally {
      setSaving(false);
    }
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

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Section 1: Jalur Pendaftaran */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-700">
              Jalur Pendaftaran & Jenjang Tujuan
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
          </div>

          {/* Section 2: Identitas Calon Santri */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 pt-2 border-t border-slate-100">
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tahun Ajaran (TA) *
              </label>
              <select
                value={form.academicYear}
                onChange={(e) =>
                  setForm({ ...form, academicYear: e.target.value })
                }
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
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kode Pendaftaran *
              </label>
              <input
                type="text"
                value={form.registrationCode}
                onChange={(e) =>
                  setForm({ ...form, registrationCode: e.target.value.toUpperCase() })
                }
                placeholder="PSB-INT-001"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                required
              />
              <p className="text-[11px] text-slate-500 mt-1 leading-tight">
                ID unik pendaftar (otomatis ikut jalur atau isi nomor formulir sendiri)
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
                placeholder="Nama SD / MI / SMP / MTs asal"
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
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 pt-2 border-t border-slate-100">
            <div className="sm:col-span-4">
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

            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Rincian Potongan / Benefit Promo
              </label>
              <input
                type="text"
                value={form.promoBenefit}
                onChange={(e) =>
                  setForm({ ...form, promoBenefit: e.target.value })
                }
                placeholder="Contoh: Potongan sesuai Program Promo Awal Tahun"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="sm:col-span-4">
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

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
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
        </form>
      </div>
    </div>
  );
}
