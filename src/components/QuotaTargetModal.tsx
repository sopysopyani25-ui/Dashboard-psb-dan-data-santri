import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { PsbQuotaTargets } from '../services/quotaService';

interface QuotaTargetModalProps {
  open: boolean;
  academicYearLabel: string;
  targets: PsbQuotaTargets;
  onClose: () => void;
  onSave: (next: PsbQuotaTargets) => void;
}

export function QuotaTargetModal({
  open,
  academicYearLabel,
  targets,
  onClose,
  onSave,
}: QuotaTargetModalProps) {
  const [form, setForm] = useState<PsbQuotaTargets>(targets);

  useEffect(() => {
    if (open) {
      setForm(targets);
    }
  }, [open, targets]);

  if (!open) return null;

  const smpTotal = form.eksternalSmp.putra + form.eksternalSmp.putri;
  const internalSmaTotal = form.internalSma.putra + form.internalSma.putri;
  const eksternalSmaTotal = form.eksternalSma.putra + form.eksternalSma.putri;
  const smaTotal = internalSmaTotal + eksternalSmaTotal;
  const grandTotal = smpTotal + smaTotal;

  const updateField = (
    group: keyof PsbQuotaTargets,
    gender: 'putra' | 'putri',
    value: string
  ) => {
    const parsed = Math.max(0, Math.min(9999, Number(value) || 0));
    setForm((prev) => ({
      ...prev,
      [group]: {
        ...prev[group],
        [gender]: parsed,
      },
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(form);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Atur Target Kuota PSB · TA {academicYearLabel}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tentukan target per jenjang dan per gender (Ikhwan & Akhwat) untuk TA {academicYearLabel}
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
          {/* Eksternal SMP IT */}
          <div className="p-3.5 bg-sky-50/70 border border-sky-200 rounded-lg space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-sky-900">
              <span>Target SMP IT (Eksternal)</span>
              <span className="font-mono tabular-nums">Total: {smpTotal}</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-700 mb-1">
                  Target Ikhwan (Putra)
                </label>
                <input
                  type="number"
                  min={0}
                  max={9999}
                  value={form.eksternalSmp.putra}
                  onChange={(e) =>
                    updateField('eksternalSmp', 'putra', e.target.value)
                  }
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-700 mb-1">
                  Target Akhwat (Putri)
                </label>
                <input
                  type="number"
                  min={0}
                  max={9999}
                  value={form.eksternalSmp.putri}
                  onChange={(e) =>
                    updateField('eksternalSmp', 'putri', e.target.value)
                  }
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>
          </div>

          {/* Internal SMA IT */}
          <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-lg space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
              <span>Target SMA IT — Jalur Internal (Kelas 9)</span>
              <span className="font-mono tabular-nums">
                Total: {internalSmaTotal}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-700 mb-1">
                  Target Ikhwan (Putra)
                </label>
                <input
                  type="number"
                  min={0}
                  max={9999}
                  value={form.internalSma.putra}
                  onChange={(e) =>
                    updateField('internalSma', 'putra', e.target.value)
                  }
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-700 mb-1">
                  Target Akhwat (Putri)
                </label>
                <input
                  type="number"
                  min={0}
                  max={9999}
                  value={form.internalSma.putri}
                  onChange={(e) =>
                    updateField('internalSma', 'putri', e.target.value)
                  }
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>
          </div>

          {/* Eksternal SMA IT */}
          <div className="p-3.5 bg-teal-50/70 border border-teal-200 rounded-lg space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-teal-900">
              <span>Target SMA IT — Jalur Eksternal</span>
              <span className="font-mono tabular-nums">
                Total: {eksternalSmaTotal}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-700 mb-1">
                  Target Ikhwan (Putra)
                </label>
                <input
                  type="number"
                  min={0}
                  max={9999}
                  value={form.eksternalSma.putra}
                  onChange={(e) =>
                    updateField('eksternalSma', 'putra', e.target.value)
                  }
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-700 mb-1">
                  Target Akhwat (Putri)
                </label>
                <input
                  type="number"
                  min={0}
                  max={9999}
                  value={form.eksternalSma.putri}
                  onChange={(e) =>
                    updateField('eksternalSma', 'putri', e.target.value)
                  }
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>
          </div>

          <div className="p-3 bg-slate-100 border border-slate-200 rounded-lg flex items-center justify-between text-xs font-semibold text-slate-800">
            <span>Total Target Gabungan (SMP IT + SMA IT)</span>
            <span className="font-mono tabular-nums">
              Ikhwan{' '}
              {form.eksternalSmp.putra +
                form.internalSma.putra +
                form.eksternalSma.putra}{' '}
              · Akhwat{' '}
              {form.eksternalSmp.putri +
                form.internalSma.putri +
                form.eksternalSma.putri}{' '}
              · Total {grandTotal}
            </span>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 cursor-pointer"
            >
              Simpan Target
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
