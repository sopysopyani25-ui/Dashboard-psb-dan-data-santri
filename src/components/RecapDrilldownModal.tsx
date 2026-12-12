import { useMemo, useState } from 'react';
import { ArrowRight, Edit3, RefreshCw, Search, X } from 'lucide-react';
import { ActiveView, Applicant } from '../types/psb';
import { StatusLabel } from './StatusLabel';

interface RecapDrilldownModalProps {
  open: boolean;
  title: string;
  subtitle: string;
  items: Applicant[];
  trackHint: 'internal' | 'external';
  onClose: () => void;
  onNavigate: (view: ActiveView) => void;
  onEditApplicant?: (applicant: Applicant) => void;
  onChangeStatus?: (applicant: Applicant) => void;
}

export function RecapDrilldownModal({
  open,
  title,
  subtitle,
  items,
  trackHint,
  onClose,
  onNavigate,
  onEditApplicant,
  onChangeStatus,
}: RecapDrilldownModalProps) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      [
        item.fullName,
        item.registrationCode,
        item.originClass,
        item.originSchoolName,
        item.domicileCity,
        item.parentName,
        item.parentPhone,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [items, search]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 truncate">
              {title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer shrink-0"
            aria-label="Tutup daftar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {items.length > 5 && (
          <div className="px-5 py-2.5 border-b border-slate-100 bg-slate-50/70">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama santri, kode daftar, asal sekolah, kota, atau wali..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <div className="py-12 px-6 text-center text-sm text-slate-500">
              {items.length === 0
                ? 'Belum ada data calon santri pada kategori ini.'
                : 'Tidak ada nama yang cocok dengan kata pencarian.'}
            </div>
          ) : (
            filtered.map((item, idx) => (
              <div
                key={item.id}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-6 h-6 rounded-md bg-slate-100 text-slate-600 text-[11px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {item.fullName}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        {item.registrationCode} · {item.gender}
                      </span>
                      <StatusLabel status={item.status} />
                    </div>
                    <div className="text-xs text-slate-600">
                      {item.targetLevel}
                      {item.track === 'internal_sma' && item.originClass !== '-'
                        ? ` · Kelas ${item.originClass}`
                        : ` · ${item.originSchoolName}`}
                      {' · '}
                      {item.domicileCity}, {item.domicileProvince}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Wali: {item.parentName} ({item.parentPhone})
                      {item.promoBenefit ? ` · ${item.promoBenefit}` : ''}
                    </div>
                  </div>
                </div>

                {(onChangeStatus || onEditApplicant) && (
                  <div className="flex items-center gap-1.5 shrink-0 pl-9 sm:pl-0">
                    {onChangeStatus && (
                      <button
                        type="button"
                        onClick={() => onChangeStatus(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Status</span>
                      </button>
                    )}
                    {onEditApplicant && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onEditApplicant(item);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-600 font-medium">
            Menampilkan <strong className="font-mono">{filtered.length}</strong>{' '}
            dari <strong className="font-mono">{items.length}</strong> data
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate(trackHint);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
            >
              <span>
                Buka Tabel{' '}
                {trackHint === 'internal' ? 'Internal' : 'Eksternal'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
