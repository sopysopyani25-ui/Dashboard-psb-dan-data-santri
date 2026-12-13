import { useMemo, useState } from 'react';
import { Calendar, Edit3, RefreshCw } from 'lucide-react';
import {
  Applicant,
  formatRupiah,
  RegistrationStatus,
  STATUS_LABELS,
  TRACK_LABELS,
} from '../types/psb';
import { PaymentStatusBadge, StatusLabel } from './StatusLabel';

interface PipelineViewProps {
  applicants: Applicant[];
  onChangeStatus: (applicant: Applicant) => void;
  onEdit: (applicant: Applicant) => void;
}

export function PipelineView({
  applicants,
  onChangeStatus,
  onEdit,
}: PipelineViewProps) {
  const [selectedStatus, setSelectedStatus] = useState<'ALL' | RegistrationStatus>('ALL');
  const [trackFilter, setTrackFilter] = useState<'ALL' | 'internal_sma' | 'eksternal'>('ALL');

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
      if (trackFilter === 'internal_sma' && a.track !== 'internal_sma') return;
      if (trackFilter === 'eksternal' && a.track === 'internal_sma') return;
      map[a.status] += 1;
    });
    return map;
  }, [applicants, trackFilter]);

  const filtered = useMemo(() => {
    return applicants.filter((a) => {
      if (selectedStatus !== 'ALL' && a.status !== selectedStatus) return false;
      if (trackFilter === 'internal_sma' && a.track !== 'internal_sma') return false;
      if (trackFilter === 'eksternal' && a.track === 'internal_sma') return false;
      return true;
    });
  }, [applicants, selectedStatus, trackFilter]);

  return (
    <div className="space-y-6">
      {/* Stage Selector Cards */}
      <div
        className={`grid grid-cols-2 sm:grid-cols-3 ${
          visibleStages.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-5'
        } gap-3`}
      >
        {visibleStages.map((stage) => {
          const active = selectedStatus === stage;
          return (
            <button
              key={stage}
              type="button"
              onClick={() =>
                setSelectedStatus((prev) => (prev === stage ? 'ALL' : stage))
              }
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-teal-50/70 border-teal-700'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <StatusLabel status={stage} />
              <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
                {countsByStatus[stage]}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {active ? 'Klik untuk tampilkan semua' : 'Klik untuk filter'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setSelectedStatus('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              selectedStatus === 'ALL'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Semua Status ({filtered.length})
          </button>
          {visibleStages.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setSelectedStatus(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                selectedStatus === st
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {STATUS_LABELS[st]} ({countsByStatus[st]})
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'ALL', label: 'Semua Jalur' },
              { id: 'internal_sma', label: 'Internal Kelas 9' },
              { id: 'eksternal', label: 'Eksternal' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTrackFilter(t.id);
                if (t.id === 'internal_sma' && selectedStatus === 'tes_seleksi') {
                  setSelectedStatus('ALL');
                }
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                trackFilter === t.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Pipeline Detailed List */}
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada pendaftar pada status dan jalur yang dipilih.
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className="p-5 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 hover:bg-slate-50/50"
            >
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-sm font-bold text-slate-900">
                    {item.fullName}
                  </span>
                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    {item.registrationCode}
                  </span>
                  <span className="text-xs text-slate-400">·</span>
                  <StatusLabel status={item.status} />
                  <span className="text-xs text-slate-400">·</span>
                  <span className="text-[11px] text-slate-600 font-mono tabular-nums">
                    Biaya Daftar:{' '}
                    {item.track === 'internal_sma'
                      ? 'Rp 0 (Gratis Internal)'
                      : formatRupiah(item.registrationFeeAmount)}
                  </span>
                  <span className="text-xs text-slate-400">·</span>
                  <span className="text-[11px] text-slate-500">Biaya Awal Tahun:</span>
                  <PaymentStatusBadge status={item.paymentStatus} />
                </div>

                <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium text-slate-700">
                    {TRACK_LABELS[item.track]}
                  </span>
                  {item.originClass && item.originClass !== '-' && (
                    <span>({item.originClass})</span>
                  )}
                  <span>·</span>
                  <span>{item.gender}</span>
                  <span>·</span>
                  <span>
                    Domisili: {item.domicileCity}, {item.domicileProvince}
                  </span>
                  <span>·</span>
                  <span>Asal: {item.originSchoolName}</span>
                  <span>·</span>
                  <span>Promo: {item.promoName}</span>
                </div>

                {(item.status === 'ragu' || item.status === 'mengundurkan_diri') && (
                  <div className="mt-2 p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <div className="text-xs font-semibold text-slate-800">
                      {item.status === 'ragu'
                        ? 'Alasan Ragu-ragu'
                        : 'Alasan Mengundurkan Diri'}
                      {item.statusCategoryReason ? ` — ${item.statusCategoryReason}` : ''}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {item.statusReason || 'Belum ada rincian alasan.'}
                    </p>
                  </div>
                )}

                {item.status === 'tes_seleksi' && item.selectionSchedule && (
                  <div className="inline-flex items-center gap-1.5 text-xs text-blue-700 font-medium pt-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Jadwal Seleksi: {item.selectionSchedule}</span>
                  </div>
                )}

                {item.followUpNotes && (
                  <div className="text-xs text-slate-500">
                    Catatan Panitia: {item.followUpNotes}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeStatus(item)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Perbarui Status & Alasan</span>
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Data</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
