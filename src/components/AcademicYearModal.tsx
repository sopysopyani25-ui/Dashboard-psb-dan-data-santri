import { useRef, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Copy,
  Download,
  KeyRound,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { Applicant, Lead } from '../types/psb';
import {
  AcademicYearConfig,
  isAllowedAcademicYear,
  isPairedCyclePsbYear,
  isValidYearFormat,
  shiftAcademicYear,
} from '../services/academicYearService';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  BOOTSTRAPPED_ADMIN_EMAILS,
} from '../firebase';
import {
  CloudAdminEmail,
  CloudAdminMember,
  CloudReportPinInfo,
  CloudReportViewer,
  DEFAULT_REPORT_PIN,
} from '../services/cloudWorkspaceService';

interface AcademicYearModalProps {
  open: boolean;
  config: AcademicYearConfig;
  allApplicants: Applicant[];
  allLeads: Lead[];
  isAdmin: boolean;
  currentUserEmail?: string;
  cloudAdmins: CloudAdminMember[];
  cloudAdminEmails?: CloudAdminEmail[];
  reportPinInfo?: CloudReportPinInfo | null;
  reportViewers?: CloudReportViewer[];
  onSaveReportPin?: (input: {
    pin: string;
    updatedBy: string;
  }) => Promise<void>;
  onRemoveReportViewer?: (uid: string) => Promise<void>;
  onAddAdminEmail?: (input: {
    email: string;
    name: string;
    addedBy: string;
  }) => Promise<void>;
  onRemoveAdminEmail?: (email: string) => Promise<void>;
  onAddCloudAdmin?: (input: {
    uid: string;
    email: string;
    name: string;
  }) => Promise<void>;
  onRemoveCloudAdmin?: (uid: string) => Promise<void>;
  onClose: () => void;
  onUpdateConfig: (next: AcademicYearConfig) => void;
  onExportBackup: (yearFilter: string) => void;
}

export function AcademicYearModal({
  open,
  config,
  allApplicants,
  allLeads,
  isAdmin,
  currentUserEmail,
  cloudAdmins,
  cloudAdminEmails = [],
  reportPinInfo = null,
  reportViewers = [],
  onSaveReportPin,
  onRemoveReportViewer,
  onAddAdminEmail,
  onRemoveAdminEmail,
  onAddCloudAdmin,
  onRemoveCloudAdmin,
  onClose,
  onUpdateConfig,
  onExportBackup,
}: AcademicYearModalProps) {
  const [newYear, setNewYear] = useState('');
  const [teamName, setTeamName] = useState(config.teamName);
  const [reportPinDraft, setReportPinDraft] = useState('');
  const [savingReportPin, setSavingReportPin] = useState(false);
  const [copiedReportPin, setCopiedReportPin] = useState(false);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminEmailName, setNewAdminEmailName] = useState('');
  const [savingEmailAdmin, setSavingEmailAdmin] = useState(false);
  const [adminUid, setAdminUid] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const modalBodyRef = useRef<HTMLDivElement | null>(null);

  if (!open || !isAdmin) return null;

  const activePinDisplay = reportPinInfo?.displayPin || DEFAULT_REPORT_PIN;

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
      setError('Daftar Tahun Ajaran dimulai dari 2024/2025.');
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Kelola Tahun Ajaran (TA), PIN Laporan &amp; Admin
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Atur periode tahun ajaran, PIN Akses Laporan (4–6 digit), dan daftar email Admin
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

        <div ref={modalBodyRef} className="p-6 overflow-y-auto space-y-6">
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

          {/* Section 1: PIN Akses Laporan & Kelola Admin */}
          <div className="space-y-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase tracking-wide">
              <ShieldCheck className="w-4 h-4 text-teal-700" />
              <span>Pengaturan PIN Laporan &amp; Kelola Admin</span>
            </div>

            {/* Pengaturan PIN Akses Laporan (4-6 Digit) */}
            {onSaveReportPin && (
              <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-sky-950">
                    <KeyRound className="w-4 h-4 text-sky-700" />
                    <span>PIN Akses Laporan (Mode Hanya Baca)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-mono font-bold bg-white border border-sky-300 text-sky-900 px-2.5 py-1 rounded-md">
                      PIN Aktif: {activePinDisplay}
                    </span>
                    {reportPinInfo?.isDefault && (
                      <span className="text-[10px] font-semibold bg-amber-100 text-amber-900 border border-amber-200 px-2 py-0.5 rounded">
                        Bawaan Awal
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(activePinDisplay);
                        setCopiedReportPin(true);
                        setTimeout(() => setCopiedReportPin(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-sky-300 text-sky-900 text-xs font-semibold rounded-md hover:bg-sky-100 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedReportPin ? 'Tersalin' : 'Salin'}</span>
                    </button>
                  </div>
                </div>

                <p className="text-xs text-sky-900 leading-relaxed">
                  Pengguna Google yang bukan Admin wajib memasukkan PIN 4–6 digit (angka atau huruf) ini untuk membuka laporan dalam <span className="font-semibold">Mode Hanya Baca</span> (tanpa nominal uang &amp; tanpa tombol aksi). Jika PIN diganti, pengguna non-admin otomatis diminta memasukkan PIN baru.
                </p>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError(null);
                    setNotice(null);
                    const cleanPin = reportPinDraft.trim();
                    if (!/^[A-Za-z0-9]{4,6}$/.test(cleanPin)) {
                      setError(
                        'PIN baru harus berupa 4–6 digit (angka atau huruf tanpa spasi, contoh: 2026).'
                      );
                      return;
                    }
                    setSavingReportPin(true);
                    try {
                      await onSaveReportPin({
                        pin: cleanPin,
                        updatedBy:
                          currentUserEmail || BOOTSTRAPPED_ADMIN_EMAIL,
                      });
                      setNotice(
                        `PIN Akses Laporan berhasil diperbarui menjadi ${cleanPin}.`
                      );
                      setReportPinDraft('');
                    } catch (err) {
                      setError(
                        err instanceof Error
                          ? err.message
                          : 'Gagal menyimpan PIN Akses Laporan.'
                      );
                    } finally {
                      setSavingReportPin(false);
                    }
                  }}
                  className="flex flex-wrap gap-2"
                >
                  <input
                    id="report-pin-draft"
                    name="reportPinDraft"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={6}
                    value={reportPinDraft}
                    onChange={(e) => setReportPinDraft(e.target.value)}
                    placeholder="Ubah PIN baru (4–6 digit angka/huruf, misal: 2026)"
                    className="flex-1 min-w-[210px] px-3 py-2 text-xs font-mono text-slate-900 placeholder:text-slate-400 bg-white border border-sky-200 rounded-lg focus:outline-none focus:border-sky-700"
                  />
                  <button
                    type="submit"
                    disabled={savingReportPin || !reportPinDraft.trim()}
                    className="px-3.5 py-2 bg-sky-700 text-white text-xs font-semibold rounded-lg hover:bg-sky-800 disabled:opacity-60 cursor-pointer shrink-0"
                  >
                    {savingReportPin ? 'Menyimpan...' : 'Simpan PIN Baru'}
                  </button>
                </form>

                {reportViewers.length > 0 && (
                  <div className="pt-2 border-t border-sky-200/80 space-y-1.5">
                    <div className="text-[11px] font-semibold text-sky-900 uppercase tracking-wide">
                      Akun Mode Hanya Baca Terhubung ({reportViewers.length})
                    </div>
                    <div className="bg-white border border-sky-200 rounded-lg divide-y divide-slate-100">
                      {reportViewers.map((viewer) => (
                        <div
                          key={viewer.uid}
                          className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">
                              {viewer.name}
                            </div>
                            <div className="text-slate-500 font-mono truncate">
                              {viewer.email}
                            </div>
                          </div>
                          {onRemoveReportViewer && (
                            <button
                              type="button"
                              onClick={() => onRemoveReportViewer(viewer.uid)}
                              title="Cabut sesi PIN akun ini"
                              className="p-1.5 text-slate-400 hover:text-red-700 rounded-md cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tambah Email Admin Baru */}
            {onAddAdminEmail && (
              <div className="bg-teal-50/70 border border-teal-200 rounded-xl p-3.5 space-y-2">
                <div className="text-xs font-bold text-teal-950">
                  Tambah Email Admin Baru (Akses Penuh + Pembayaran Awal Tahun)
                </div>
                <p className="text-[11px] text-teal-900/90 leading-relaxed">
                  Admin Default &amp; seluruh Email Admin terdata langsung masuk tanpa PIN dan memiliki akses penuh ke seluruh fitur termasuk menu Pembayaran Awal Tahun, kelola data, target kuota, serta pengaturan PIN Laporan.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="email"
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="Email Google (contoh: tu.psb@gmail.com)"
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newAdminEmailName}
                      onChange={(e) => setNewAdminEmailName(e.target.value)}
                      placeholder="Nama / Jabatan (contoh: Staf TU)"
                      className="flex-1 min-w-0 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                    />
                    <button
                      type="button"
                      disabled={savingEmailAdmin}
                      onClick={async () => {
                        setError(null);
                        setNotice(null);
                        setSavingEmailAdmin(true);
                        try {
                          await onAddAdminEmail({
                            email: newAdminEmail,
                            name: newAdminEmailName,
                            addedBy:
                              currentUserEmail || BOOTSTRAPPED_ADMIN_EMAIL,
                          });
                          const added = newAdminEmail.trim().toLowerCase();
                          setNewAdminEmail('');
                          setNewAdminEmailName('');
                          setNotice(
                            `Email admin ${added} berhasil ditambahkan dengan akses penuh.`
                          );
                        } catch (err) {
                          setError(
                            err instanceof Error
                              ? err.message
                              : 'Gagal menambahkan email admin.'
                          );
                        } finally {
                          setSavingEmailAdmin(false);
                        }
                      }}
                      className="px-3.5 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 disabled:opacity-60 cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      {savingEmailAdmin ? 'Menyimpan...' : 'Tambah Admin'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Daftar Admin Aktif */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                Daftar Admin Aktif (Akses Penuh Tanpa PIN)
              </div>
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                {BOOTSTRAPPED_ADMIN_EMAILS.map((email) => (
                  <div
                    key={email}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">
                        Admin Default Sistem
                      </div>
                      <div className="text-slate-500 font-mono truncate">
                        {email}
                      </div>
                    </div>
                    <span className="text-[11px] font-mono font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded shrink-0">
                      Default
                    </span>
                  </div>
                ))}

                {cloudAdminEmails.map((item) => (
                  <div
                    key={item.email}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">
                        {item.name}
                      </div>
                      <div className="text-slate-500 font-mono truncate">
                        {item.email} · Admin Terdata
                      </div>
                    </div>
                    {onRemoveAdminEmail && (
                      <button
                        type="button"
                        onClick={() => onRemoveAdminEmail(item.email)}
                        title="Hapus email admin ini"
                        className="p-1.5 text-slate-400 hover:text-red-700 rounded-md cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}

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
                        title="Hapus admin ini"
                        className="p-1.5 text-slate-400 hover:text-red-700 rounded-md cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {onAddCloudAdmin && (
              <details className="pt-1">
                <summary className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer select-none">
                  Opsi Lanjutan: Tambah Manual via UID Akun Google
                </summary>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                  <input
                    type="text"
                    value={adminUid}
                    onChange={(e) => setAdminUid(e.target.value)}
                    placeholder="UID Akun Google"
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
                          setNotice('Admin berhasil ditambahkan.');
                        } catch (err) {
                          setError(
                            err instanceof Error
                              ? err.message
                              : 'Gagal menambahkan admin.'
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
              </details>
            )}
          </div>

          {/* Section 2: Daftar Tahun Ajaran */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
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
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {yr === '2024/2025'
                          ? 'Basis Data Santri Aktif (mandiri)'
                          : yr === '2025/2026'
                            ? 'Basis Data Santri & PSB (tidak saling memengaruhi)'
                            : yr === '2026/2027'
                              ? 'PSB: Basis Data mandiri · Santri Aktif ↔ PSB 2027/2028'
                              : isPairedCyclePsbYear(yr)
                                ? `PSB ${yr} beriringan +1 TA dengan Santri ${shiftAcademicYear(yr, -1)}`
                                : 'Arsip Tahun Ajaran'}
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

          {/* Section 3: Identitas Tim / Petugas PSB */}
          <div className="pt-4 border-t border-slate-200 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase tracking-wide">
              <Users className="w-3.5 h-3.5 text-teal-700" />
              <span>Identitas Petugas / Tim PSB Aktif</span>
            </div>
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

          {/* Section 4: Backup Data */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="text-xs font-bold text-slate-800 uppercase tracking-wide">
              Cadangan Data PSB (JSON)
            </div>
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
