import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  Applicant,
  DOUBT_REASON_CATEGORIES,
  RegistrationStatus,
  STATUS_LABELS,
  WITHDRAWAL_REASON_CATEGORIES,
} from '../types/psb';

interface StatusReasonModalProps {
  applicant: Applicant | null;
  onClose: () => void;
  onSubmit: (
    applicantId: string,
    payload: {
      status: RegistrationStatus;
      statusCategoryReason: string;
      statusReason: string;
      selectionSchedule: string;
      followUpNotes: string;
    }
  ) => Promise<void>;
}

export function StatusReasonModal({
  applicant,
  onClose,
  onSubmit,
}: StatusReasonModalProps) {
  const [status, setStatus] = useState<RegistrationStatus>('mendaftar');
  const [statusCategoryReason, setStatusCategoryReason] = useState('');
  const [statusReason, setStatusReason] = useState('');
  const [selectionSchedule, setSelectionSchedule] = useState('');
  const [followUpNotes, setFollowUpNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
      setFollowUpNotes(applicant.followUpNotes || '');
      setError(null);
    }
  }, [applicant]);

  if (!applicant) return null;

  const isInternalTrack = applicant.track === 'internal_sma';
  const needsReason = status === 'ragu' || status === 'mengundurkan_diri';
  const categories =
    status === 'ragu' ? DOUBT_REASON_CATEGORIES : WITHDRAWAL_REASON_CATEGORIES;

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

    setSaving(true);
    setError(null);
    try {
      await onSubmit(applicant.id, {
        status,
        statusCategoryReason,
        statusReason,
        selectionSchedule,
        followUpNotes,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Perbarui Status Pendaftaran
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}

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

          {needsReason && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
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
              {saving ? 'Menyimpan...' : 'Simpan Status'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
