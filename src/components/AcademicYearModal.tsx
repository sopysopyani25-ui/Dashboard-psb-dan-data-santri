import { useRef, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Download,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { Applicant, Lead } from '../types/psb';
import {
  AcademicYearConfig,
  isAllowedAcademicYear,
  isValidYearFormat,
} from '../services/academicYearService';
import {
  CloudAccessRequest,
  CloudAdminMember,
} from '../services/cloudWorkspaceService';

interface AcademicYearModalProps {
  open: boolean;
  config: AcademicYearConfig;
  allApplicants: Applicant[];
  allLeads: Lead[];
  isCloudMode: boolean;
  isAdmin: boolean;
  currentUserUid?: string;
  cloudAdmins: CloudAdminMember[];
  cloudAccessRequests?: CloudAccessRequest[];
  requestPending?: boolean;
  requestingAccess?: boolean;
  onRequestAccess?: () => Promise<void>;
  onApproveAccessRequest?: (req: CloudAccessRequest) => Promise<void>;
  onRejectAccessRequest?: (uid: string) => Promise<void>;
  onAddCloudAdmin?: (input: {
    uid: string;
    email: string;
    name: string;
  }) => Promise<void>;
  onRemoveCloudAdmin?: (uid: string) => Promise<void>;
  onClose: () => void;
  onUpdateConfig: (next: AcademicYearConfig) => void;
  onExportBackup: (yearFilter: string) => void;
  onImportBackup: (jsonText: string) => Promise<{
    importedApplicants: number;
    importedLeads: number;
    yearsFound: string[];
  }>;
}

export function AcademicYearModal({
  open,
  config,
  allApplicants,
  allLeads,
  isCloudMode,
  isAdmin,
  currentUserUid,
  cloudAdmins,
  cloudAccessRequests = [],
  requestPending = false,
  requestingAccess = false,
  onRequestAccess,
  onApproveAccessRequest,
  onRejectAccessRequest,
  onAddCloudAdmin,
  onRemoveCloudAdmin,
  onClose,
  onUpdateConfig,
  onExportBackup,
  onImportBackup,
}: AcademicYearModalProps) {
  const [newYear, setNewYear] = useState('');
  const [teamName, setTeamName] = useState(config.teamName);
  const [adminUid, setAdminUid] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [processingRequestUid, setProcessingRequestUid] = useState<string | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleAddYear = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const cleaned = newYear.trim();
    if (!isValidYearFormat(cleaned)) {
      setError('Gunakan format Tahun Ajaran YYYY/YYYY (contoh: 2028/2029).');
      return;
    }
    if (!isAllowedAcademicYear(cleaned)) {
      setError('Daftar Tahun Ajaran dimulai dari 2026/2027.');
      return;
    }
    if (config.years.includes(cleaned)) {
      setError(`Tahun Ajaran ${cleaned} sudah terdaftar.`);
      return;
    }
    onUpdateConfig({
      ...config,
      years: [...config.years, cleaned],
      activeYear: cleaned,
    });
    setNewYear('');
    setNotice(`Tahun Ajaran ${cleaned} berhasil ditambahkan & diaktifkan.`);
  };

  const handleSaveTeam = () => {
    setError(null);
    onUpdateConfig({
      ...config,
      teamName: teamName.trim() || 'Tim Panitia PSB',
    });
    setNotice('Nama tim / petugas PSB berhasil diperbarui.');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    try {
      const text = await file.text();
      const res = await onImportBackup(text);
      setNotice(
        `Berhasil mengimpor ${res.importedApplicants} pendaftar dan ${res.importedLeads} kontak leads.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'File JSON backup tidak valid.'
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Kelola Tahun Ajaran (TA) & Tim PSB
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Buka periode tahun ajaran baru, atur tim panitia aktif, serta ekspor/impor data serah terima antarperiode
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

        <div className="p-6 overflow-y-auto space-y-6">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}
          {notice && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800">
              {notice}
            </div>
          )}

          {/* Section 1: Daftar Tahun Ajaran */}
          <div className="space-y-3">
            <div className="text-xs font-bold text-slate-800 uppercase tracking-wide">
              Daftar Tahun Ajaran Tersedia
            </div>

            <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
              {config.years.map((yr) => {
                const appCount = allApplicants.filter(
                  (a) => a.academicYear === yr
                ).length;
                const leadCount = allLeads.filter(
                  (l) => l.academicYear === yr
                ).length;
                const isActive = config.activeYear === yr;
                return (
                  <div
                    key={yr}
                    className={`px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
                      isActive ? 'bg-teal-50/70' : 'bg-white'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900 font-mono">
                        TA {yr}
                      </div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                        {appCount} Pendaftar · {leadCount} Leads
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateConfig({ ...config, activeYear: yr })
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-teal-700 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {isActive && <Check className="w-3.5 h-3.5" />}
                      <span>{isActive ? 'TA Aktif' : 'Pilih TA Ini'}</span>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Add New TA */}
            <form onSubmit={handleAddYear} className="flex flex-wrap gap-2 pt-1">
              <input
                type="text"
                value={newYear}
                onChange={(e) => setNewYear(e.target.value)}
                placeholder="Tambah TA baru (contoh: 2028/2029)"
                className="flex-1 min-w-[200px] px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>Tambah TA Baru</span>
              </button>
            </form>
          </div>

          {/* Section 2: Identitas Tim / Petugas PSB */}
          <div className="pt-4 border-t border-slate-200 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase tracking-wide">
              <Users className="w-3.5 h-3.5 text-teal-700" />
              <span>Identitas Petugas / Tim PSB Aktif</span>
            </div>
            <p className="text-xs text-slate-500">
              Siapapun yang bertugas menjadi tim PSB dapat menuliskan nama petugas atau nama tim agar tercatat pada setiap input data.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="Contoh: Ust. Ridwan · Panitia PSB 2027"
                className="flex-1 min-w-[200px] px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
              <button
                type="button"
                onClick={handleSaveTeam}
                className="px-4 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                Simpan Nama Tim
              </button>
            </div>
          </div>

          {/* Section 3: Akses Tim Cloud (1 Database Bersama) */}
          {isCloudMode && (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase tracking-wide">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
                <span>Akses Tim Cloud (1 Data Semua Perangkat)</span>
              </div>
              {isAdmin ? (
                <>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Anggota tim lain cukup login dengan email Google masing-masing lalu klik &ldquo;Minta Akses Tim ke Admin&rdquo;. Nama mereka akan muncul di bawah ini untuk Anda setujui dengan 1 klik.
                  </p>

                  {cloudAccessRequests.length > 0 && (
                    <div className="bg-amber-50 border border-amber-300 rounded-lg overflow-hidden">
                      <div className="px-3.5 py-2 border-b border-amber-200 text-xs font-bold text-amber-900">
                        Permintaan Akses Masuk ({cloudAccessRequests.length})
                      </div>
                      <div className="divide-y divide-amber-200/80">
                        {cloudAccessRequests.map((req) => {
                          const isBusy = processingRequestUid === req.uid;
                          return (
                            <div
                              key={req.uid}
                              className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-white/70"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 truncate">
                                  {req.name}
                                </div>
                                <div className="text-slate-600 font-mono truncate">
                                  {req.email}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {onApproveAccessRequest && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={async () => {
                                      setError(null);
                                      setNotice(null);
                                      setProcessingRequestUid(req.uid);
                                      try {
                                        await onApproveAccessRequest(req);
                                        setNotice(
                                          `Akses ${req.email} berhasil disetujui.`
                                        );
                                      } catch (err) {
                                        setError(
                                          err instanceof Error
                                            ? err.message
                                            : 'Gagal menyetujui permintaan.'
                                        );
                                      } finally {
                                        setProcessingRequestUid(null);
                                      }
                                    }}
                                    className="px-3 py-1.5 bg-teal-700 text-white font-semibold rounded-md hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                                  >
                                    {isBusy ? 'Memproses...' : 'Terima'}
                                  </button>
                                )}
                                {onRejectAccessRequest && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={async () => {
                                      setError(null);
                                      setNotice(null);
                                      setProcessingRequestUid(req.uid);
                                      try {
                                        await onRejectAccessRequest(req.uid);
                                      } catch (err) {
                                        setError(
                                          err instanceof Error
                                            ? err.message
                                            : 'Gagal menolak permintaan.'
                                        );
                                      } finally {
                                        setProcessingRequestUid(null);
                                      }
                                    }}
                                    className="px-2.5 py-1.5 bg-white border border-slate-300 text-slate-700 font-semibold rounded-md hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
                                  >
                                    Tolak
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {cloudAdmins.length > 0 && (
                    <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                      {cloudAdmins.map((member) => (
                        <div
                          key={member.uid}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">
                              {member.name}
                            </div>
                            <div className="text-slate-500 font-mono truncate">
                              {member.email} · {member.uid}
                            </div>
                          </div>
                          {onRemoveCloudAdmin && (
                            <button
                              type="button"
                              onClick={() => onRemoveCloudAdmin(member.uid)}
                              title="Hapus akses admin tim"
                              className="p-1.5 text-slate-400 hover:text-red-700 rounded-md cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {onAddCloudAdmin && (
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                        Atau Tambah Manual via ID Akun (UID)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={adminUid}
                          onChange={(e) => setAdminUid(e.target.value)}
                          placeholder="UID Akun Google Tim"
                          className="px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                        />
                        <input
                          type="text"
                          value={adminName}
                          onChange={(e) => setAdminName(e.target.value)}
                          placeholder="Nama Petugas"
                          className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
                        />
                        <div className="flex gap-1.5">
                          <input
                            type="email"
                            value={adminEmail}
                            onChange={(e) => setAdminEmail(e.target.value)}
                            placeholder="Email Google"
                            className="flex-1 min-w-0 px-3 py-2 text-xs border border-slate-200 rounded-lg"
                          />
                          <button
                            type="button"
                            disabled={savingAdmin}
                            onClick={async () => {
                              setError(null);
                              setNotice(null);
                              setSavingAdmin(true);
                              try {
                                await onAddCloudAdmin({
                                  uid: adminUid,
                                  email: adminEmail,
                                  name: adminName,
                                });
                                setAdminUid('');
                                setAdminEmail('');
                                setAdminName('');
                                setNotice('Akses tim Cloud berhasil ditambahkan.');
                              } catch (err) {
                                setError(
                                  err instanceof Error
                                    ? err.message
                                    : 'Gagal menambahkan akses tim.'
                                );
                              } finally {
                                setSavingAdmin(false);
                              }
                            }}
                            className="px-3 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer shrink-0"
                          >
                            Tambah
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 space-y-2.5">
                  <div>
                    Anda masuk sebagai petugas standar. Klik tombol di bawah untuk mengirim permintaan akses otomatis ke admin utama agar semua data tim langsung terbuka:
                  </div>
                  {onRequestAccess && (
                    <button
                      type="button"
                      disabled={requestPending || requestingAccess}
                      onClick={onRequestAccess}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                        requestPending
                          ? 'bg-emerald-100 text-emerald-900 border border-emerald-300 cursor-default'
                          : 'bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-60'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {requestingAccess
                          ? 'Mengirim Permintaan...'
                          : requestPending
                            ? 'Permintaan Sudah Dikirim · Menunggu Admin'
                            : 'Minta Akses ke Admin'}
                      </span>
                    </button>
                  )}
                  <div className="pt-1 border-t border-slate-200 text-[11px] text-slate-500">
                    ID Akun (UID):{' '}
                    <span className="font-mono font-bold text-slate-900 select-all">
                      {currentUserUid || '-'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Section 4: Backup & Serah Terima Data Antar Tim / Tahun */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="text-xs font-bold text-slate-800 uppercase tracking-wide">
              Serah Terima & Backup Data PSB (JSON)
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {isCloudMode
                ? 'Anda sedang menggunakan Sinkronisasi Cloud Google. Anda tetap dapat mengunduh cadangan JSON kapan saja.'
                : 'Gunakan fitur ekspor/impor JSON ini untuk memindahkan data ke perangkat panitia berikutnya atau mengarsipkan data tiap Tahun Ajaran.'}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onExportBackup(config.activeYear)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  Ekspor TA{' '}
                  {config.activeYear === 'ALL' ? 'Semua' : config.activeYear}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onExportBackup('ALL')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Ekspor Semua TA</span>
              </button>

              {!isCloudMode && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Impor Backup JSON</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
