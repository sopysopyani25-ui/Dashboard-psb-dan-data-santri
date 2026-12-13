import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Edit3,
  FileCheck2,
  RefreshCw,
} from 'lucide-react';
import {
  Applicant,
  computeReRegistrationDocsProgress,
  formatRupiah,
  RegistrationStatus,
  REREGISTRATION_DOC_ITEMS,
  ReRegistrationDocKey,
  ReRegistrationDocs,
  STATUS_LABELS,
  TRACK_LABELS,
} from '../types/psb';
import { PaymentStatusBadge, StatusLabel } from './StatusLabel';

interface PipelineViewProps {
  applicants: Applicant[];
  onChangeStatus: (applicant: Applicant) => void;
  onEdit: (applicant: Applicant) => void;
  onUpdateReRegistrationDocs?: (
    applicantId: string,
    docs: ReRegistrationDocs
  ) => Promise<void>;
}

type DocFilter = 'ALL' | 'INCOMPLETE' | 'COMPLETE';

export function PipelineView({
  applicants,
  onChangeStatus,
  onEdit,
  onUpdateReRegistrationDocs,
}: PipelineViewProps) {
  const [selectedStatus, setSelectedStatus] = useState<'ALL' | RegistrationStatus>('ALL');
  const [trackFilter, setTrackFilter] = useState<'ALL' | 'internal_sma' | 'eksternal'>('ALL');
  const [docFilter, setDocFilter] = useState<DocFilter>('ALL');
  const [expandedDocsMap, setExpandedDocsMap] = useState<Record<string, boolean>>({});
  const [savingDocApplicantId, setSavingDocApplicantId] = useState<string | null>(null);
  const [docSaveError, setDocSaveError] = useState<string | null>(null);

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

  const docSummaryForDiterima = useMemo(() => {
    let totalDiterima = 0;
    let completeCount = 0;
    let incompleteCount = 0;
    applicants.forEach((a) => {
      if (trackFilter === 'internal_sma' && a.track !== 'internal_sma') return;
      if (trackFilter === 'eksternal' && a.track === 'internal_sma') return;
      if (a.status !== 'diterima') return;
      totalDiterima += 1;
      const prog = computeReRegistrationDocsProgress(a.reRegistrationDocs);
      if (prog.isComplete) completeCount += 1;
      else incompleteCount += 1;
    });
    return { totalDiterima, completeCount, incompleteCount };
  }, [applicants, trackFilter]);

  const filtered = useMemo(() => {
    return applicants.filter((a) => {
      if (selectedStatus !== 'ALL' && a.status !== selectedStatus) return false;
      if (trackFilter === 'internal_sma' && a.track !== 'internal_sma') return false;
      if (trackFilter === 'eksternal' && a.track === 'internal_sma') return false;
      if (docFilter !== 'ALL') {
        if (a.status !== 'diterima') return false;
        const prog = computeReRegistrationDocsProgress(a.reRegistrationDocs);
        if (docFilter === 'COMPLETE' && !prog.isComplete) return false;
        if (docFilter === 'INCOMPLETE' && prog.isComplete) return false;
      }
      return true;
    });
  }, [applicants, selectedStatus, trackFilter, docFilter]);

  const toggleDocPanel = (id: string) => {
    setExpandedDocsMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleToggleSingleDoc = async (
    applicant: Applicant,
    key: ReRegistrationDocKey
  ) => {
    if (!onUpdateReRegistrationDocs) return;
    const current = computeReRegistrationDocsProgress(applicant.reRegistrationDocs).docs;
    const nextDocs: ReRegistrationDocs = {
      ...current,
      [key]: !current[key],
    };
    setDocSaveError(null);
    setSavingDocApplicantId(applicant.id);
    try {
      await onUpdateReRegistrationDocs(applicant.id, nextDocs);
    } catch (err) {
      setDocSaveError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan progres berkas daftar ulang.'
      );
    } finally {
      setSavingDocApplicantId(null);
    }
  };

  const handleSetAllDocs = async (applicant: Applicant, checked: boolean) => {
    if (!onUpdateReRegistrationDocs) return;
    const nextDocs: ReRegistrationDocs = {
      fc_ktp_ortu: checked,
      fc_kk: checked,
      mou: checked,
      fc_nisn: checked,
      fc_raport: checked,
      fc_ijazah: checked,
    };
    setDocSaveError(null);
    setSavingDocApplicantId(applicant.id);
    try {
      await onUpdateReRegistrationDocs(applicant.id, nextDocs);
    } catch (err) {
      setDocSaveError(
        err instanceof Error
          ? err.message
          : 'Gagal memperbarui seluruh berkas daftar ulang.'
      );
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
          return (
            <button
              key={stage}
              type="button"
              onClick={() => {
                const next = selectedStatus === stage ? 'ALL' : stage;
                setSelectedStatus(next);
                if (next !== 'ALL' && next !== 'diterima') {
                  setDocFilter('ALL');
                }
              }}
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

      {/* Ringkasan & Filter Berkas Daftar Ulang (Khusus Status Diterima) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
            <FileCheck2 className="w-4 h-4 text-teal-700" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900 uppercase tracking-wide">
              Daftar Ulang Berkas Santri Diterima
            </div>
            <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
              <span className="font-semibold text-emerald-700">
                {docSummaryForDiterima.completeCount} lengkap (6/6)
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

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setDocFilter('ALL')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              docFilter === 'ALL'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Semua Tahap
          </button>
          <button
            type="button"
            onClick={() => {
              setDocFilter('INCOMPLETE');
              setSelectedStatus('diterima');
            }}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              docFilter === 'INCOMPLETE'
                ? 'bg-white text-amber-800 shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Berkas Belum Lengkap ({docSummaryForDiterima.incompleteCount})
          </button>
          <button
            type="button"
            onClick={() => {
              setDocFilter('COMPLETE');
              setSelectedStatus('diterima');
            }}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              docFilter === 'COMPLETE'
                ? 'bg-white text-emerald-800 shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Berkas Lengkap ({docSummaryForDiterima.completeCount})
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setSelectedStatus('ALL');
              setDocFilter('ALL');
            }}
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
              onClick={() => {
                setSelectedStatus(st);
                if (st !== 'diterima') setDocFilter('ALL');
              }}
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

      {docSaveError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
          {docSaveError}
        </div>
      )}

      {/* Pipeline Detailed List */}
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada pendaftar pada status dan jalur yang dipilih.
          </div>
        ) : (
          filtered.map((item) => {
            const docProgress = computeReRegistrationDocsProgress(
              item.reRegistrationDocs
            );
            const showDocsPanel =
              item.status === 'diterima' || docProgress.checkedCount > 0;
            const isDocsExpanded = Boolean(expandedDocsMap[item.id]);
            const isSavingThisDoc = savingDocApplicantId === item.id;

            return (
              <div
                key={item.id}
                className="p-5 flex flex-col gap-3 hover:bg-slate-50/40"
              >
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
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
                      <span className="text-[11px] text-slate-500">
                        Biaya Awal Tahun:
                      </span>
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

                    {(item.status === 'ragu' ||
                      item.status === 'mengundurkan_diri') && (
                      <div className="mt-2 p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                        <div className="text-xs font-semibold text-slate-800">
                          {item.status === 'ragu'
                            ? 'Alasan Ragu-ragu'
                            : 'Alasan Mengundurkan Diri'}
                          {item.statusCategoryReason
                            ? ` — ${item.statusCategoryReason}`
                            : ''}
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

                    {/* Compact Progres Daftar Ulang Berkas */}
                    {showDocsPanel && (
                      <div className="pt-1 max-w-xl">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                            {docProgress.isComplete ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <CheckSquare className="w-3.5 h-3.5 text-teal-700" />
                            )}
                            <span>Progres Berkas Daftar Ulang</span>
                          </span>
                          <span
                            className={`font-mono tabular-nums font-bold ${
                              docProgress.isComplete
                                ? 'text-emerald-700'
                                : 'text-teal-800'
                            }`}
                          >
                            {docProgress.checkedCount}/{docProgress.totalCount}{' '}
                            berkas ({docProgress.progressPct}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1">
                          <div
                            className={`h-full rounded-full transition-all ${
                              docProgress.isComplete
                                ? 'bg-emerald-600'
                                : 'bg-teal-600'
                            }`}
                            style={{ width: `${docProgress.progressPct}%` }}
                          />
                        </div>
                        {!isDocsExpanded && (
                          <div className="text-[11px] text-slate-500 mt-1">
                            {docProgress.isComplete
                              ? 'Semua 6 berkas daftar ulang sudah diterima.'
                              : `Belum masuk: ${docProgress.missingLabels.join(', ')}`}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {showDocsPanel && onUpdateReRegistrationDocs && (
                      <button
                        type="button"
                        onClick={() => toggleDocPanel(item.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                          isDocsExpanded
                            ? 'bg-teal-50 border-teal-700 text-teal-900'
                            : 'bg-white border-teal-300 text-teal-800 hover:bg-teal-50'
                        }`}
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                        <span>
                          Ceklis Berkas ({docProgress.checkedCount}/
                          {docProgress.totalCount})
                        </span>
                        {isDocsExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onChangeStatus(item)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Perbarui Status</span>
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

                {/* Inline Expandable 6-Document Checklist */}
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
                          : 'Centang Semua (6/6)'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {REREGISTRATION_DOC_ITEMS.map((docItem) => {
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
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
