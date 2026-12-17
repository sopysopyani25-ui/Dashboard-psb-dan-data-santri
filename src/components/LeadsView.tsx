import { useMemo, useState } from 'react';
import {
  ArrowRightCircle,
  CalendarClock,
  Edit3,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  LEAD_CATEGORY_LABELS,
  Lead,
  LeadCategory,
  TRACK_LABELS,
} from '../types/psb';
import {
  SiblingProspectItem,
  SiblingProspectStatus,
  SiblingYearSummary,
} from '../utils/siblingProspects';
import { SiblingFollowUpSection } from './SiblingFollowUpSection';
import { LeadCategoryText, LeadFollowUpText } from './StatusLabel';

interface LeadsViewProps {
  leads: Lead[];
  activeYear?: string;
  siblingProspects?: SiblingProspectItem[];
  siblingYearSummaries?: SiblingYearSummary[];
  siblingAllYearsTotal?: number;
  unscheduledSiblingCount?: number;
  onSelectAcademicYear?: (year: string) => void;
  onChangeSiblingFollowUpStatus?: (
    item: SiblingProspectItem,
    status: SiblingProspectStatus
  ) => Promise<void>;
  onChangeActualGrade?: (
    item: SiblingProspectItem,
    grade: string
  ) => Promise<void>;
  onEnrollSibling?: (item: SiblingProspectItem) => void;
  unsyncedExternalCount?: number;
  onSyncExternalApplicants?: () => Promise<{
    createdCount: number;
    convertedCount: number;
    totalSynced: number;
  }>;
  onAddNew: (defaultCategory?: LeadCategory) => void;
  onEdit: (lead: Lead) => void;
  onConvertToApplicant: (lead: Lead) => void;
  onDelete: (lead: Lead) => void;
  readOnly?: boolean;
}

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatIndoDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(y, m - 1, d));
}

function buildLeadWhatsAppUrl(lead: Lead): string {
  const guardian = lead.contactName.trim() || 'Wali Santri';
  const childPart = lead.childName.trim()
    ? `ananda ${lead.childName.trim()}`
    : 'putra/putri Bapak/Ibu';
  const message = `Assalamu'alaikum Bapak/Ibu ${guardian}, menyambung informasi pendaftaran ${childPart} di pesantren kami.`;
  return `https://wa.me/6285210168787?text=${encodeURIComponent(message)}`;
}

export function LeadsView({
  leads,
  activeYear = 'ALL',
  siblingProspects = [],
  siblingYearSummaries = [],
  siblingAllYearsTotal = 0,
  unscheduledSiblingCount = 0,
  onSelectAcademicYear,
  onChangeSiblingFollowUpStatus,
  onChangeActualGrade,
  onEnrollSibling,
  unsyncedExternalCount = 0,
  onSyncExternalApplicants,
  onAddNew,
  onEdit,
  onConvertToApplicant,
  onDelete,
  readOnly = false,
}: LeadsViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | LeadCategory>('ALL');
  const [search, setSearch] = useState('');
  const [syncingExternal, setSyncingExternal] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const handleManualSyncExternal = async () => {
    if (!onSyncExternalApplicants || syncingExternal) return;
    setSyncingExternal(true);
    setSyncNotice(null);
    try {
      const res = await onSyncExternalApplicants();
      if (res.totalSynced === 0) {
        setSyncNotice(
          'Seluruh pendaftar eksternal SMP & SMA sudah sinkron ke data Leads.'
        );
      } else {
        setSyncNotice(
          `Berhasil menyinkronkan ${res.totalSynced} pendaftar eksternal ke Leads (${res.createdCount} baru dibuat, ${res.convertedCount} status diperbarui ke Sudah Mendaftar).`
        );
      }
    } catch {
      setSyncNotice('Gagal menyinkronkan pendaftar eksternal ke data Leads.');
    } finally {
      setSyncingExternal(false);
    }
  };

  const categories: LeadCategory[] = [
    'kontak_baru',
    'kontak_lama_bertanya',
    'wali_santri_mendaftar_kembali',
  ];

  const counts = useMemo(() => {
    const res: Record<LeadCategory, number> = {
      kontak_baru: 0,
      kontak_lama_bertanya: 0,
      wali_santri_mendaftar_kembali: 0,
    };
    leads.forEach((l) => {
      res[l.leadCategory] += 1;
    });
    return res;
  }, [leads]);

  const filtered = useMemo(() => {
    return leads.filter((l) => {
      if (categoryFilter !== 'ALL' && l.leadCategory !== categoryFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = [
          l.contactName,
          l.phone,
          l.childName,
          l.domicileCity,
          l.originSchoolName,
          l.infoSource,
          l.infoSourceDetail || '',
          l.existingSantriRef,
          l.inquirySummary,
          l.nextFollowUpDate,
          l.leadInputDate || '',
          l.isAutoFromRegistration ? 'auto dari pendaftaran walk-in' : '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [leads, categoryFilter, search]);

  const todayIso = getLocalTodayIso();

  return (
    <div className="space-y-5">
      {/* Top Category Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {categories.map((cat) => {
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() =>
                setCategoryFilter((prev) => (prev === cat ? 'ALL' : cat))
              }
              className={`text-left p-5 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-teal-50/70 border-teal-700'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <LeadCategoryText category={cat} />
              <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
                {counts[cat]}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {cat === 'kontak_baru' && 'Kontak calon wali santri yang baru masuk'}
                {cat === 'kontak_lama_bertanya' && 'Kontak lama yang kembali menanyakan PSB'}
                {cat === 'wali_santri_mendaftar_kembali' && 'Wali santri existing mendaftarkan anak berikutnya'}
              </div>
            </button>
          );
        })}
      </div>

      {!readOnly && onChangeSiblingFollowUpStatus && onEnrollSibling && (
        <SiblingFollowUpSection
          variant="full"
          activeYear={activeYear}
          prospects={siblingProspects}
          yearSummaries={siblingYearSummaries}
          allYearsTotal={siblingAllYearsTotal}
          unscheduledCount={unscheduledSiblingCount}
          onSelectAcademicYear={onSelectAcademicYear}
          onChangeStatus={onChangeSiblingFollowUpStatus}
          onChangeActualGrade={onChangeActualGrade}
          onEnrollSibling={onEnrollSibling}
        />
      )}

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama kontak wali, nomor WA, nama anak, domisili, atau referensi santri..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setCategoryFilter('ALL')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                categoryFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua ({leads.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'kontak_baru'
                  ? 'Kontak Baru'
                  : cat === 'kontak_lama_bertanya'
                    ? 'Kontak Lama'
                    : 'Wali Terdata'}
              </button>
            ))}
          </div>

          {!readOnly && onSyncExternalApplicants && (
            <button
              type="button"
              onClick={handleManualSyncExternal}
              disabled={syncingExternal}
              title="Sinkronkan pendaftar eksternal SMP & SMA yang belum masuk ke data Leads"
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                unsyncedExternalCount > 0
                  ? 'bg-sky-50 text-sky-900 border-sky-300 hover:bg-sky-100'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${syncingExternal ? 'animate-spin' : ''}`}
              />
              <span>
                {syncingExternal
                  ? 'Menyinkronkan...'
                  : unsyncedExternalCount > 0
                    ? `Sinkronkan Eksternal (${unsyncedExternalCount})`
                    : 'Sinkronkan Eksternal'}
              </span>
            </button>
          )}

          {!readOnly && (
            <button
              type="button"
              onClick={() => onAddNew()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Kontak Lead</span>
            </button>
          )}
        </div>
      </div>

      {syncNotice && (
        <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between gap-3 text-xs text-teal-900">
          <span>{syncNotice}</span>
          <button
            type="button"
            onClick={() => setSyncNotice(null)}
            className="text-teal-700 hover:text-teal-950 font-semibold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Leads Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <div className="text-sm font-semibold text-slate-800">
              Belum ada data kontak leads pada kategori ini
            </div>
            <p className="text-xs text-slate-500">
              Catat kontak baru, kontak lama yang bertanya lagi, atau wali santri existing yang mendaftarkan anak berikutnya.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Kontak & No. WhatsApp</th>
                  <th className="py-3 px-4">Kategori Kontak Lead</th>
                  <th className="py-3 px-4">Calon Santri & Minat Jalur</th>
                  <th className="py-3 px-4">Domisili & Sumber Info</th>
                  <th className="py-3 px-4">Ringkasan Pertanyaan</th>
                  <th className="py-3 px-4">Tindak Lanjut</th>
                  <th className="py-3 px-4">Jadwal Follow-up</th>
                  {!readOnly && <th className="py-3 px-4 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((lead) => {
                  const isActiveFollowUp =
                    lead.followUpStatus === 'sudah_diinfo' ||
                    lead.followUpStatus === 'berminat';
                  const hasSchedule =
                    isActiveFollowUp && Boolean(lead.nextFollowUpDate);
                  const isOverdue =
                    hasSchedule && lead.nextFollowUpDate < todayIso;
                  const isDueToday =
                    hasSchedule && lead.nextFollowUpDate === todayIso;

                  return (
                    <tr key={lead.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-semibold text-slate-900">
                          {lead.contactName}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          {lead.phone}
                        </div>
                        {lead.leadInputDate && (
                          <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                            Input: {formatIndoDate(lead.leadInputDate)}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <LeadCategoryText category={lead.leadCategory} />
                        {lead.leadCategory === 'wali_santri_mendaftar_kembali' &&
                          lead.existingSantriRef && (
                            <div className="text-xs text-slate-600 mt-1">
                              Ref: {lead.existingSantriRef}
                            </div>
                          )}
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div className="text-xs font-semibold text-slate-800">
                          {lead.childName
                            ? `${lead.childName} (${lead.childGender})`
                            : `Belum diisi (${lead.childGender})`}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {TRACK_LABELS[lead.track]}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div className="text-xs text-slate-800">
                          {lead.domicileCity || '-'} · {lead.originSchoolName || '-'}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Info: {lead.infoSource || '-'}
                          {lead.infoSourceDetail ? ` — ${lead.infoSourceDetail}` : ''}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top max-w-[260px]">
                        <div className="text-xs text-slate-600 leading-relaxed">
                          {lead.inquirySummary || '-'}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <LeadFollowUpText status={lead.followUpStatus} />
                        {lead.isAutoFromRegistration && (
                          <div className="mt-1">
                            <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold bg-sky-50 text-sky-800 border border-sky-200 rounded whitespace-nowrap">
                              Auto dari Pendaftaran
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        {!hasSchedule ? (
                          <span className="text-xs text-slate-400">-</span>
                        ) : isOverdue ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded bg-red-100 text-red-800 border border-red-200">
                              <CalendarClock className="w-3 h-3" />
                              <span>Terlewat</span>
                            </span>
                            <div className="text-xs font-bold text-red-700 font-mono tabular-nums">
                              {formatIndoDate(lead.nextFollowUpDate)}
                            </div>
                          </div>
                        ) : isDueToday ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded bg-amber-100 text-amber-900 border border-amber-300">
                              <CalendarClock className="w-3 h-3" />
                              <span>Hari Ini</span>
                            </span>
                            <div className="text-xs font-bold text-amber-900 font-mono tabular-nums">
                              {formatIndoDate(lead.nextFollowUpDate)}
                            </div>
                          </div>
                        ) : (
                          <div className="text-xs font-medium text-slate-700 font-mono tabular-nums">
                            {formatIndoDate(lead.nextFollowUpDate)}
                          </div>
                        )}
                      </td>

                      {!readOnly && (
                        <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <a
                              href={buildLeadWhatsAppUrl(lead)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Buka WhatsApp dengan pesan pembuka otomatis"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Chat WA</span>
                            </a>
                            {lead.followUpStatus !== 'dikonversi' && (
                              <button
                                type="button"
                                onClick={() => onConvertToApplicant(lead)}
                                title="Konversi menjadi Pendaftar PSB"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer"
                              >
                                <ArrowRightCircle className="w-3.5 h-3.5" />
                                <span>Daftarkan</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onEdit(lead)}
                              title={`Edit ${LEAD_CATEGORY_LABELS[lead.leadCategory]}`}
                              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(lead)}
                              title="Hapus Lead"
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
