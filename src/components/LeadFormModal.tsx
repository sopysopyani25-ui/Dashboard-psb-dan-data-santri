import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { formatFirestoreErrorForUi } from '../firebase';
import {
  DEFAULT_ACADEMIC_YEAR,
  Gender,
  getInfoSourceDetailHint,
  INFO_SOURCE_OPTIONS,
  LEAD_CATEGORY_LABELS,
  LEAD_FOLLOWUP_LABELS,
  Lead,
  LeadCategory,
  LeadFollowUpStatus,
  LeadFormInput,
  normalizeInfoSourceOption,
  normalizePromoName,
  RegistrationTrack,
  SIBLING_INFO_SOURCE,
} from '../types/psb';
import {
  deriveTargetLevel,
  normalizeLeadFollowUpStatus,
  validateLeadInput,
} from '../utils/validation';

interface LeadFormModalProps {
  open: boolean;
  editingLead: Lead | null;
  defaultCategory?: LeadCategory;
  availableYears: string[];
  defaultAcademicYear: string;
  onClose: () => void;
  onSubmit: (data: LeadFormInput) => Promise<void>;
}

function buildDefaultLead(
  editing: Lead | null,
  defaultAcademicYear: string,
  defaultCategory?: LeadCategory
): LeadFormInput {
  if (editing) {
    return {
      academicYear: editing.academicYear || DEFAULT_ACADEMIC_YEAR,
      contactName: editing.contactName,
      phone: editing.phone,
      leadCategory: editing.leadCategory,
      childName: editing.childName,
      childGender: editing.childGender,
      targetLevel: editing.targetLevel,
      track: editing.track,
      domicileCity: editing.domicileCity,
      originSchoolName: editing.originSchoolName,
      infoSource: normalizeInfoSourceOption(editing.infoSource),
      infoSourceDetail: editing.infoSourceDetail || '',
      promoInterest: normalizePromoName(editing.promoInterest),
      existingSantriRef: editing.existingSantriRef,
      inquirySummary: editing.inquirySummary,
      followUpStatus: normalizeLeadFollowUpStatus(editing.followUpStatus),
      nextFollowUpDate:
        editing.followUpStatus !== 'dikonversi' &&
        editing.followUpStatus !== 'tidak_lanjut'
          ? editing.nextFollowUpDate || ''
          : '',
      convertedApplicantId: editing.convertedApplicantId,
      isAutoFromRegistration: Boolean(editing.isAutoFromRegistration),
      leadInputDate: editing.leadInputDate || '',
    };
  }
  return {
    academicYear: defaultAcademicYear,
    contactName: '',
    phone: '',
    leadCategory: defaultCategory || 'kontak_baru',
    childName: '',
    childGender: 'Putra',
    targetLevel: 'SMP IT',
    track: 'eksternal_smp',
    domicileCity: '',
    originSchoolName: '',
    infoSource: 'Media Sosial (IG / TikTok / YouTube)',
    infoSourceDetail: '',
    promoInterest: '',
    existingSantriRef: '',
    inquirySummary: '',
    followUpStatus: 'sudah_diinfo',
    nextFollowUpDate: '',
    convertedApplicantId: '',
  };
}

export function LeadFormModal({
  open,
  editingLead,
  defaultCategory,
  availableYears,
  defaultAcademicYear,
  onClose,
  onSubmit,
}: LeadFormModalProps) {
  const [form, setForm] = useState<LeadFormInput>(() =>
    buildDefaultLead(editingLead, defaultAcademicYear, defaultCategory)
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(buildDefaultLead(editingLead, defaultAcademicYear, defaultCategory));
      setError(null);
    }
  }, [open, editingLead, defaultAcademicYear, defaultCategory]);

  if (!open) return null;

  const handleTrackChange = (track: RegistrationTrack) => {
    setForm((prev) => ({
      ...prev,
      track,
      targetLevel: deriveTargetLevel(track),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateLeadInput(form);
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
      setError(formatFirestoreErrorForUi(err, 'Gagal menyimpan kontak lead.'));
    } finally {
      setSaving(false);
    }
  };

  const isTerminalFollowUpStatus =
    form.followUpStatus === 'dikonversi' ||
    form.followUpStatus === 'tidak_lanjut';
  const infoSourceHint = getInfoSourceDetailHint(form.infoSource);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {editingLead ? 'Edit Kontak Lead PSB' : 'Input Kontak Lead PSB'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kategorikan kontak baru, kontak lama bertanya kembali, atau wali santri terdata yang mendaftar kembali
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

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Category Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Kategori Kontak Lead *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  'kontak_baru',
                  'kontak_lama_bertanya',
                  'wali_santri_mendaftar_kembali',
                ] as LeadCategory[]
              ).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() =>
                    setForm((prev) => {
                      const shouldSuggestSibling =
                        !editingLead &&
                        cat === 'wali_santri_mendaftar_kembali' &&
                        (!prev.infoSource ||
                          prev.infoSource ===
                            'Media Sosial (IG / TikTok / YouTube)' ||
                          prev.infoSource === 'Saudara / Kerabat');
                      return {
                        ...prev,
                        leadCategory: cat,
                        infoSource: shouldSuggestSibling
                          ? SIBLING_INFO_SOURCE
                          : prev.infoSource,
                      };
                    })
                  }
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    form.leadCategory === cat
                      ? 'bg-teal-50 border-teal-700 text-teal-950'
                      : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                  }`}
                >
                  <div className="text-xs font-bold leading-snug">
                    {LEAD_CATEGORY_LABELS[cat]}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {form.leadCategory === 'wali_santri_mendaftar_kembali' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Referensi Santri / Alumni Terdata
              </label>
              <input
                type="text"
                value={form.existingSantriRef}
                onChange={(e) =>
                  setForm({ ...form, existingSantriRef: e.target.value })
                }
                placeholder="Contoh: Wali dari Ahmad Fauzan (Kelas 9A Putra / Alumni 2025)"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tahun Ajaran (TA)
              </label>
              <select
                value={form.academicYear}
                onChange={(e) =>
                  setForm({ ...form, academicYear: e.target.value })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-700"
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
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Kontak / Wali *
              </label>
              <input
                type="text"
                value={form.contactName}
                onChange={(e) =>
                  setForm({ ...form, contactName: e.target.value })
                }
                placeholder="Contoh: Bapak Irfan Maulana"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                No. WhatsApp / Telepon *
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="0812-xxxx-xxxx"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Calon Santri / Anak
              </label>
              <input
                type="text"
                value={form.childName}
                onChange={(e) =>
                  setForm({ ...form, childName: e.target.value })
                }
                placeholder="Nama calon santri (opsional jika baru bertanya)"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Putra / Putri
                </label>
                <select
                  value={form.childGender}
                  onChange={(e) =>
                    setForm({ ...form, childGender: e.target.value as Gender })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-700"
                >
                  <option value="Putra">Putra</option>
                  <option value="Putri">Putri</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jalur Tujuan
                </label>
                <select
                  value={form.track}
                  onChange={(e) =>
                    handleTrackChange(e.target.value as RegistrationTrack)
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-700"
                >
                  <option value="eksternal_smp">Eksternal SMP IT</option>
                  <option value="eksternal_sma">Eksternal SMA IT</option>
                  <option value="internal_sma">Internal Kelas 9 → SMA IT</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kota / Kab Domisili
              </label>
              <input
                type="text"
                value={form.domicileCity}
                onChange={(e) =>
                  setForm({ ...form, domicileCity: e.target.value })
                }
                placeholder="Contoh: Kota Tangerang Selatan"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sekolah Asal
              </label>
              <input
                type="text"
                value={form.originSchoolName}
                onChange={(e) =>
                  setForm({ ...form, originSchoolName: e.target.value })
                }
                placeholder="Nama SD / MI / SMP asal"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sumber Informasi Pesantren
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
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-700"
              >
                {INFO_SOURCE_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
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
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-5 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Status Tindak Lanjut
                </label>
                <select
                  value={form.followUpStatus}
                  onChange={(e) => {
                    const nextStatus = e.target.value as LeadFollowUpStatus;
                    const nextIsTerminal =
                      nextStatus === 'dikonversi' ||
                      nextStatus === 'tidak_lanjut';
                    setForm({
                      ...form,
                      followUpStatus: nextStatus,
                      nextFollowUpDate: nextIsTerminal
                        ? ''
                        : form.nextFollowUpDate,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-700"
                >
                  {(
                    [
                      'sudah_diinfo',
                      'berminat',
                      'dikonversi',
                      'tidak_lanjut',
                    ] as LeadFollowUpStatus[]
                  ).map((st) => (
                    <option key={st} value={st}>
                      {LEAD_FOLLOWUP_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jadwal Follow-up Berikutnya (Opsional)
                </label>
                <input
                  type="date"
                  disabled={isTerminalFollowUpStatus}
                  value={isTerminalFollowUpStatus ? '' : form.nextFollowUpDate}
                  onChange={(e) =>
                    setForm({ ...form, nextFollowUpDate: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-700 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                />
                {isTerminalFollowUpStatus && (
                  <p className="text-[11px] text-slate-500 mt-1 leading-tight">
                    Otomatis nonaktif untuk status Sudah Jadi Pendaftar / Tidak Lanjut.
                  </p>
                )}
              </div>
            </div>

            <div className="sm:col-span-7">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Ringkasan Pertanyaan / Kebutuhan Wali
              </label>
              <textarea
                rows={4}
                value={form.inquirySummary}
                onChange={(e) =>
                  setForm({ ...form, inquirySummary: e.target.value })
                }
                placeholder="Catat pertanyaan biaya, asrama, jadwal survei, atau informasi yang diminta..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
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
              className="px-4 py-2 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
            >
              {saving
                ? 'Menyimpan...'
                : editingLead
                  ? 'Simpan Perubahan'
                  : 'Simpan Kontak Lead'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
