import { useEffect, useState } from 'react';
import { CheckSquare, X } from 'lucide-react';
import { formatFirestoreErrorForUi } from '../firebase';
import {
  Applicant,
  computeReRegistrationDocsProgress,
  DEFAULT_PAYMENT_STATUS,
  DEFAULT_REGISTRATION_FEE,
  DEFAULT_REREGISTRATION_DOCS,
  DOUBT_REASON_CATEGORIES,
  formatRupiah,
  getRaguDefinition,
  getReRegistrationDocItems,
  INITIAL_PAYMENT_STATUS_OPTIONS,
  normalizePaymentStatus,
  normalizeRegistrationFee,
  normalizeReRegistrationDocs,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_OPTIONS,
  PaymentStatus,
  RegistrationStatus,
  ReRegistrationDocKey,
  ReRegistrationDocs,
  STATUS_LABELS,
  WITHDRAWAL_REASON_CATEGORIES,
} from '../types/psb';

interface StatusReasonModalProps {
  applicant: Applicant | null;
  hasTuAccess?: boolean;
  onClose: () => void;
  onSubmit: (
    applicantId: string,
    payload: {
      status: RegistrationStatus;
      statusCategoryReason: string;
      statusReason: string;
      selectionSchedule: string;
      followUpNotes: string;
      paymentStatus?: PaymentStatus;
      registrationFeeAmount: number;
      reRegistrationDocs: ReRegistrationDocs;
    }
  ) => Promise<void>;
}

export function StatusReasonModal({
  applicant,
  hasTuAccess = true,
  onClose,
  onSubmit,
}: StatusReasonModalProps) {
  const [status, setStatus] = useState<RegistrationStatus>('mendaftar');
  const [statusCategoryReason, setStatusCategoryReason] = useState('');
  const [statusReason, setStatusReason] = useState('');
  const [selectionSchedule, setSelectionSchedule] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>(
    DEFAULT_PAYMENT_STATUS
  );
  const [feeInput, setFeeInput] = useState<string>(
    String(DEFAULT_REGISTRATION_FEE)
  );
  const [reRegistrationDocs, setReRegistrationDocs] =
    useState<ReRegistrationDocs>(DEFAULT_REREGISTRATION_DOCS);
  const [followUpNotes, setFollowUpNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const applicantId = applicant?.id ?? null;

  useEffect(() => {
    if (applicant) {
      const initialStatus =
        applicant.track === 'internal_sma' && applicant.status === 'tes_seleksi'
          ? 'mendaftar'
          : applicant.status;
      setStatus(initialStatus);
      setStatusCategoryReason(applicant.statusCategoryReason || '');
      setStatusReason(applicant.statusReason || '');
      setSelectionSchedule(
        applicant.track === 'internal_sma' ? '' : applicant.selectionSchedule || ''
      );
      setPaymentStatus(normalizePaymentStatus(applicant.paymentStatus));
      setFeeInput(
        applicant.track === 'internal_sma'
          ? '0'
          : String(normalizeRegistrationFee(applicant.registrationFeeAmount))
      );
      setReRegistrationDocs(
        normalizeReRegistrationDocs(applicant.reRegistrationDocs)
      );
      setFollowUpNotes(applicant.followUpNotes || '');
      setError(null);
    }
    // Re-sync only when target applicant changes or modal opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applicantId]);

  if (!applicant) return null;

  const isInternalTrack = applicant.track === 'internal_sma';
  const needsReason = status === 'ragu' || status === 'mengundurkan_diri';
  const categories =
    status === 'ragu' ? DOUBT_REASON_CATEGORIES : WITHDRAWAL_REASON_CATEGORIES;
  const numericFee =
    feeInput.trim() === ''
      ? null
      : Math.min(100000000, Math.max(0, Math.round(Number(feeInput))));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (needsReason && statusReason.trim().length < 3) {
      setError(
        status === 'ragu'
          ? 'Mohon isi penjelasan alasan ragu-ragu minimal 3 karakter.'
          : 'Mohon isi penjelasan alasan mengundurkan diri minimal 3 karakter.'
      );
      return;
    }
    if (numericFee === null || !Number.isFinite(numericFee)) {
      setError('Nominal biaya pendaftaran wajib diisi (isi 0 jika gratis).');
      return;
    }

    const isTuLockedPayment =
      !hasTuAccess &&
      (applicant.paymentStatus === 'cicilan_daftar_ulang' ||
        applicant.paymentStatus === 'lunas_daftar_ulang');

    setSaving(true);
    setError(null);
    try {
      await onSubmit(applicant.id, {
        status,
        statusCategoryReason,
        statusReason,
        selectionSchedule,
        followUpNotes,
        ...(isTuLockedPayment ? {} : { paymentStatus }),
        registrationFeeAmount: numericFee,
        reRegistrationDocs,
      });
      onClose();
    } catch (err) {
      setError(
        formatFirestoreErrorForUi(err, 'Gagal memperbarui status.')
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Perbarui Status &amp; Pembayaran
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {applicant.fullName} · {applicant.registrationCode}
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
          <div className="p-6 overflow-y-auto space-y-4 flex-1">

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Pilih Status Proses PSB
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(
                [
                  'mendaftar',
                  'ragu',
                  'tes_seleksi',
                  'diterima',
                  'mengundurkan_diri',
                ] as RegistrationStatus[]
              )
                .filter((st) => !(isInternalTrack && st === 'tes_seleksi'))
                .map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatus(st)}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border text-left transition-colors cursor-pointer ${
                    status === st
                      ? 'bg-teal-50 border-teal-700 text-teal-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {STATUS_LABELS[st]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <div className="p-3 rounded-lg bg-slate-50/70 border border-slate-200">
              <div className="flex items-center justify-between gap-2 mb-1">
                <label
                  className={`block text-xs font-semibold ${
                    isInternalTrack ? 'text-slate-500' : 'text-slate-800'
                  }`}
                >
                  Nominal Biaya Pendaftaran (Rp)
                </label>
                <span className="text-[11px] font-medium text-emerald-700">
                  {isInternalTrack ? 'Gratis' : 'Lunas Daftar'}
                </span>
              </div>
              <input
                type="number"
                min={0}
                max={100000000}
                step={1}
                disabled={isInternalTrack}
                value={isInternalTrack ? '0' : feeInput}
                onChange={(e) => {
                  if (isInternalTrack) return;
                  setFeeInput(e.target.value);
                }}
                className={`w-full px-3 py-2 text-sm font-mono tabular-nums border rounded-lg focus:outline-none ${
                  isInternalTrack
                    ? 'bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed'
                    : 'bg-white border-slate-200 focus:border-teal-700'
                }`}
              />
              <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                {isInternalTrack
                  ? 'Nonaktif — internal tidak berbayar (Rp 0)'
                  : numericFee !== null
                    ? `${formatRupiah(numericFee)}${numericFee === 0 ? ' (Gratis)' : ''}`
                    : 'Isi 0 jika gratis'}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50/70 border border-slate-200">
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                Status Pembayaran Biaya Awal Tahun
              </label>
              {!hasTuAccess &&
              (paymentStatus === 'cicilan_daftar_ulang' ||
                paymentStatus === 'lunas_daftar_ulang') ? (
                <div className="space-y-1.5">
                  <div className="px-3 py-2 text-sm font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                    {PAYMENT_STATUS_LABELS[paymentStatus]}
                  </div>
                  <p className="text-[11px] text-slate-500 leading-tight">
                    Cicilan &amp; pelunasan Biaya Awal Tahun dikelola Tim TU di menu Keuangan Awal Tahun.
                  </p>
                </div>
              ) : (
                <>
                  <select
                    value={
                      hasTuAccess ||
                      INITIAL_PAYMENT_STATUS_OPTIONS.includes(paymentStatus)
                        ? paymentStatus
                        : DEFAULT_PAYMENT_STATUS
                    }
                    onChange={(e) =>
                      setPaymentStatus(e.target.value as PaymentStatus)
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-700"
                  >
                    {(hasTuAccess
                      ? PAYMENT_STATUS_OPTIONS
                      : INITIAL_PAYMENT_STATUS_OPTIONS
                    ).map((pst) => (
                      <option key={pst} value={pst}>
                        {PAYMENT_STATUS_LABELS[pst]}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1 leading-tight">
                    {hasTuAccess
                      ? 'Terpisah dari biaya pendaftaran — khusus status biaya awal tahun.'
                      : 'Opsi awal: Belum Bayar / Lunas Pendaftaran. Cicilan & pelunasan Awal Tahun dikelola Tim TU.'}
                  </p>
                </>
              )}
            </div>
          </div>

          {needsReason && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
              {status === 'ragu' && (
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-md text-[11px] text-amber-900 leading-snug">
                  <span className="font-bold">
                    Definisi {isInternalTrack ? 'Internal Ragu' : 'Eksternal Ragu'}:
                  </span>{' '}
                  {getRaguDefinition(applicant.track)}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {status === 'ragu'
                    ? 'Kategori Alasan Ragu-ragu'
                    : 'Kategori Alasan Mengundurkan Diri'}
                </label>
                <select
                  value={statusCategoryReason}
                  onChange={(e) => setStatusCategoryReason(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-700"
                >
                  <option value="">Pilih kategori alasan...</option>
                  {categories.map((cat) => (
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
                <textarea
                  rows={3}
                  value={statusReason}
                  onChange={(e) => setStatusReason(e.target.value)}
                  placeholder={
                    status === 'ragu'
                      ? 'Jelaskan hal yang masih diragukan orang tua / santri...'
                      : 'Jelaskan alasan pengunduran diri dari proses PSB...'
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                  required
                />
              </div>
            </div>
          )}

          {!isInternalTrack && status === 'tes_seleksi' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jadwal / Sesi Tes Seleksi
              </label>
              <input
                type="text"
                value={selectionSchedule}
                onChange={(e) => setSelectionSchedule(e.target.value)}
                placeholder="Contoh: Sabtu, 19 Des 2026 · 08.00 WIB (Gelombang 1)"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          )}

          {(() => {
            const requiredDocItems = getReRegistrationDocItems(applicant.track);
            const docProgress = computeReRegistrationDocsProgress(
              reRegistrationDocs,
              applicant.track
            );
            const showDocsChecklist =
              status === 'diterima' || docProgress.checkedCount > 0;
            if (!showDocsChecklist) return null;

            const handleToggleDoc = (key: ReRegistrationDocKey) => {
              setReRegistrationDocs((prev) => ({
                ...prev,
                [key]: !prev[key],
              }));
            };

            const handleToggleAllDocs = (checked: boolean) => {
              setReRegistrationDocs((prev) => {
                const next = { ...prev };
                for (const docItem of requiredDocItems) {
                  next[docItem.key] = checked;
                }
                return next;
              });
            };

            return (
              <div className="p-4 bg-teal-50/50 border border-teal-200 rounded-lg space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckSquare className="w-4 h-4 text-teal-700" />
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Daftar Ulang Berkas Santri
                      </div>
                      <div className="text-[11px] text-slate-600 tabular-nums">
                        {docProgress.checkedCount}/{docProgress.totalCount}{' '}
                        berkas lengkap ({docProgress.progressPct}%)
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleAllDocs(!docProgress.isComplete)}
                      className="text-[11px] font-semibold text-teal-800 hover:underline cursor-pointer"
                    >
                      {docProgress.isComplete ? 'Kosongkan' : 'Centang Semua'}
                    </button>
                  </div>
                </div>

                <div className="w-full h-1.5 bg-white border border-teal-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      docProgress.isComplete ? 'bg-emerald-600' : 'bg-teal-600'
                    }`}
                    style={{ width: `${docProgress.progressPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {requiredDocItems.map((docItem) => {
                    const checked = reRegistrationDocs[docItem.key];
                    return (
                      <label
                        key={docItem.key}
                        className={`flex items-center gap-2.5 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'bg-white border-emerald-300 text-slate-900 font-medium'
                            : 'bg-white/70 border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleDoc(docItem.key)}
                          className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600 cursor-pointer shrink-0"
                        />
                        <span className="leading-snug">{docItem.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Catatan Tindak Lanjut Panitia
            </label>
            <textarea
              rows={2}
              value={followUpNotes}
              onChange={(e) => setFollowUpNotes(e.target.value)}
              placeholder="Catatan hasil komunikasi dengan wali santri..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          </div>

          <div className="px-6 py-4 border-t border-slate-200 bg-white space-y-3 shrink-0">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 leading-relaxed">
                {error}
              </div>
            )}
            <div className="flex items-center justify-end gap-3">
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
                {saving ? 'Menyimpan...' : 'Simpan Status'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
