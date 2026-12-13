import { useRef, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Copy,
  Download,
  KeyRound,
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
  isPairedCyclePsbYear,
  isValidYearFormat,
  shiftAcademicYear,
} from '../services/academicYearService';
import {
  ADMISI_DEFAULT_EMAIL,
  BOOTSTRAPPED_ADMIN_EMAIL,
  BOOTSTRAPPED_ADMIN_EMAILS,
} from '../firebase';
import {
  CloudAccessRequest,
  CloudAdminEmail,
  CloudAdminMember,
  CloudTeamMember,
  CloudTeamPinInfo,
  CloudTuMember,
  CloudTuPinInfo,
} from '../services/cloudWorkspaceService';

interface AcademicYearModalProps {
  open: boolean;
  config: AcademicYearConfig;
  allApplicants: Applicant[];
  allLeads: Lead[];
  isCloudMode: boolean;
  isAdmin: boolean;
  isAdmisiDefault?: boolean;
  hasTeamAccess?: boolean;
  hasTuAccess?: boolean;
  currentUserUid?: string;
  currentUserEmail?: string;
  cloudAdmins: CloudAdminMember[];
  cloudAdminEmails?: CloudAdminEmail[];
  cloudAccessRequests?: CloudAccessRequest[];
  teamPinInfo?: CloudTeamPinInfo | null;
  cloudTeamMembers?: CloudTeamMember[];
  tuPinInfo?: CloudTuPinInfo | null;
  cloudTuMembers?: CloudTuMember[];
  requestPending?: boolean;
  requestingAccess?: boolean;
  onSaveTeamPin?: (input: { pin: string; updatedBy: string }) => Promise<void>;
  onDeleteTeamPin?: () => Promise<void>;
  onRemoveTeamMember?: (uid: string) => Promise<void>;
  onJoinWithPin?: (pin: string) => Promise<void>;
  onSaveTuPin?: (input: { pin: string; updatedBy: string }) => Promise<void>;
  onDeleteTuPin?: () => Promise<void>;
  onRemoveTuMember?: (uid: string) => Promise<void>;
  onJoinWithTuPin?: (pin: string) => Promise<void>;
  onRequestAccess?: () => Promise<void>;
  onApproveAccessRequest?: (req: CloudAccessRequest) => Promise<void>;
  onRejectAccessRequest?: (uid: string) => Promise<void>;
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
  isAdmisiDefault = false,
  hasTeamAccess = false,
  hasTuAccess = false,
  currentUserUid,
  currentUserEmail,
  cloudAdmins,
  cloudAdminEmails = [],
  cloudAccessRequests = [],
  teamPinInfo = null,
  cloudTeamMembers = [],
  tuPinInfo = null,
  cloudTuMembers = [],
  requestPending = false,
  requestingAccess = false,
  onSaveTeamPin,
  onDeleteTeamPin,
  onRemoveTeamMember,
  onJoinWithPin,
  onSaveTuPin,
  onDeleteTuPin,
  onRemoveTuMember,
  onJoinWithTuPin,
  onRequestAccess,
  onApproveAccessRequest,
  onRejectAccessRequest,
  onAddAdminEmail,
  onRemoveAdminEmail,
  onAddCloudAdmin,
  onRemoveCloudAdmin,
  onClose,
  onUpdateConfig,
  onExportBackup,
  onImportBackup,
}: AcademicYearModalProps) {
  const [newYear, setNewYear] = useState('');
  const [teamName, setTeamName] = useState(config.teamName);
  const [pinDraft, setPinDraft] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [copiedPin, setCopiedPin] = useState(false);
  const [joinPinInput, setJoinPinInput] = useState('');
  const [joiningPin, setJoiningPin] = useState(false);
  const [tuPinDraft, setTuPinDraft] = useState('');
  const [savingTuPin, setSavingTuPin] = useState(false);
  const [copiedTuPin, setCopiedTuPin] = useState(false);
  const [joinTuPinInput, setJoinTuPinInput] = useState('');
  const [joiningTuPin, setJoiningTuPin] = useState(false);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminEmailName, setNewAdminEmailName] = useState('');
  const [savingEmailAdmin, setSavingEmailAdmin] = useState(false);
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

          {/* Section 3: Admin & Tim Cloud (1 Database Bersama) */}
          {isCloudMode && (
            <div className="pt-4 border-t border-slate-200 space-y-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase tracking-wide">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
                <span>Admin & Tim Cloud (1 Data Semua Perangkat)</span>
              </div>
              {isAdmin ? (
                <>
                  {/* Card 1: Kode PIN Tim (Paling Simpel — Tanpa Minta Akses) */}
                  {onSaveTeamPin && (
                    <div className="bg-sky-50 border border-sky-200 rounded-xl p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-sky-950">
                          <KeyRound className="w-4 h-4 text-sky-700" />
                          <span>Kode PIN Tim (Langsung Buka Tanpa ACC Admin)</span>
                        </div>
                        {teamPinInfo?.displayPin && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-mono font-bold bg-white border border-sky-300 text-sky-900 px-2.5 py-1 rounded-md">
                              PIN Aktif: {teamPinInfo.displayPin}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(
                                  teamPinInfo.displayPin
                                );
                                setCopiedPin(true);
                                setTimeout(() => setCopiedPin(false), 2000);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-sky-300 text-sky-900 text-xs font-semibold rounded-md hover:bg-sky-100 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              <span>{copiedPin ? 'Tersalin' : 'Salin'}</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <p className="text-xs text-sky-900 leading-relaxed">
                        Bagikan 1 Kode PIN ini ke panitia. Siapa pun yang login memakai emailnya sendiri lalu memasukkan PIN ini langsung terhubung ke 1 database bersama tanpa perlu Anda ACC satu per satu. Jika ada anggota keluar/resign, cukup ganti Kode PIN di bawah.
                      </p>

                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={pinDraft}
                          onChange={(e) => setPinDraft(e.target.value)}
                          placeholder={
                            teamPinInfo?.displayPin
                              ? 'Ketik PIN baru untuk mengganti...'
                              : 'Buat Kode PIN (contoh: UQPSB27)'
                          }
                          className="flex-1 min-w-[200px] px-3 py-2 text-xs font-mono bg-white border border-sky-200 rounded-lg focus:outline-none focus:border-sky-700"
                        />
                        <button
                          type="button"
                          disabled={savingPin}
                          onClick={async () => {
                            setError(null);
                            setNotice(null);
                            setSavingPin(true);
                            try {
                              await onSaveTeamPin({
                                pin: pinDraft,
                                updatedBy:
                                  currentUserEmail || BOOTSTRAPPED_ADMIN_EMAIL,
                              });
                              setNotice(
                                `Kode PIN Tim berhasil ${teamPinInfo?.displayPin ? 'diganti' : 'disimpan'}. Semua akun dengan PIN lama otomatis diminta memasukkan PIN baru.`
                              );
                              setPinDraft('');
                            } catch (err) {
                              setError(
                                err instanceof Error
                                  ? err.message
                                  : 'Gagal menyimpan Kode PIN.'
                              );
                            } finally {
                              setSavingPin(false);
                            }
                          }}
                          className="px-3.5 py-2 bg-sky-700 text-white text-xs font-semibold rounded-lg hover:bg-sky-800 disabled:opacity-60 cursor-pointer shrink-0"
                        >
                          {savingPin
                            ? 'Menyimpan...'
                            : teamPinInfo?.displayPin
                              ? 'Ganti Kode PIN'
                              : 'Simpan Kode PIN'}
                        </button>
                        {teamPinInfo?.displayPin && onDeleteTeamPin && (
                          <button
                            type="button"
                            disabled={savingPin}
                            onClick={async () => {
                              setError(null);
                              setNotice(null);
                              setSavingPin(true);
                              try {
                                await onDeleteTeamPin();
                                setNotice(
                                  'Kode PIN Tim dinonaktifkan. Hanya email admin terdaftar yang bisa mengakses.'
                                );
                              } catch (err) {
                                setError(
                                  err instanceof Error
                                    ? err.message
                                    : 'Gagal menonaktifkan PIN.'
                                );
                              } finally {
                                setSavingPin(false);
                              }
                            }}
                            className="px-3 py-2 bg-white border border-red-200 text-red-700 text-xs font-semibold rounded-lg hover:bg-red-50 disabled:opacity-60 cursor-pointer shrink-0"
                          >
                            Nonaktifkan
                          </button>
                        )}
                      </div>

                      {cloudTeamMembers.length > 0 && (
                        <div className="pt-2 border-t border-sky-200/80 space-y-1.5">
                          <div className="text-[11px] font-semibold text-sky-900 uppercase tracking-wide">
                            Perangkat Terhubung Pakai PIN ({cloudTeamMembers.length})
                          </div>
                          <div className="bg-white border border-sky-200 rounded-lg divide-y divide-slate-100">
                            {cloudTeamMembers.map((member) => (
                              <div
                                key={member.uid}
                                className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 truncate">
                                    {member.name}
                                  </div>
                                  <div className="text-slate-500 font-mono truncate">
                                    {member.email}
                                  </div>
                                </div>
                                {onRemoveTeamMember && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onRemoveTeamMember(member.uid)
                                    }
                                    title="Cabut akses anggota ini"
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

                  {/* Card 2: Kode PIN Khusus Tim TU (Khusus Admisi Default — Tidak Terlihat Admin Lain) */}
                  {isAdmisiDefault && onSaveTuPin ? (
                    <div className="bg-teal-50 border border-teal-200 rounded-xl p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-teal-950">
                          <KeyRound className="w-4 h-4 text-teal-700" />
                          <span>
                            Kode PIN Khusus Tim TU (Keuangan Awal Tahun)
                          </span>
                        </div>
                        {tuPinInfo?.displayPin && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-mono font-bold bg-white border border-teal-300 text-teal-900 px-2.5 py-1 rounded-md">
                              PIN TU: {tuPinInfo.displayPin}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(
                                  tuPinInfo.displayPin
                                );
                                setCopiedTuPin(true);
                                setTimeout(() => setCopiedTuPin(false), 2000);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-teal-300 text-teal-900 text-xs font-semibold rounded-md hover:bg-teal-100 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              <span>{copiedTuPin ? 'Tersalin' : 'Salin'}</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <p className="text-xs text-teal-900 leading-relaxed">
                        Hanya <span className="font-mono font-semibold">{ADMISI_DEFAULT_EMAIL}</span> yang dapat melihat &amp; mengatur PIN ini. Bagikan 1 PIN ini khusus kepada petugas <span className="font-semibold">Tim TU</span> agar menu <span className="font-semibold">Keuangan Awal Tahun &amp; Input Pembayaran</span> terbuka (cukup 1x input di awal). Admin terdaftar lain tidak dapat mengakses/menginput pembayaran TU.
                      </p>

                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={tuPinDraft}
                          onChange={(e) => setTuPinDraft(e.target.value)}
                          placeholder={
                            tuPinInfo?.displayPin
                              ? 'Ketik PIN Tim TU baru...'
                              : 'Buat Kode PIN Tim TU (contoh: TUPSB27)'
                          }
                          className="flex-1 min-w-[200px] px-3 py-2 text-xs font-mono bg-white border border-teal-200 rounded-lg focus:outline-none focus:border-teal-700"
                        />
                        <button
                          type="button"
                          disabled={savingTuPin}
                          onClick={async () => {
                            setError(null);
                            setNotice(null);
                            setSavingTuPin(true);
                            try {
                              await onSaveTuPin({
                                pin: tuPinDraft,
                                updatedBy:
                                  currentUserEmail || ADMISI_DEFAULT_EMAIL,
                              });
                              setNotice(
                                `Kode PIN Tim TU berhasil ${tuPinInfo?.displayPin ? 'diganti' : 'disimpan'}.`
                              );
                              setTuPinDraft('');
                            } catch (err) {
                              setError(
                                err instanceof Error
                                  ? err.message
                                  : 'Gagal menyimpan Kode PIN Tim TU.'
                              );
                            } finally {
                              setSavingTuPin(false);
                            }
                          }}
                          className="px-3.5 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 disabled:opacity-60 cursor-pointer shrink-0"
                        >
                          {savingTuPin
                            ? 'Menyimpan...'
                            : tuPinInfo?.displayPin
                              ? 'Ganti PIN TU'
                              : 'Simpan PIN TU'}
                        </button>
                        {tuPinInfo?.displayPin && onDeleteTuPin && (
                          <button
                            type="button"
                            disabled={savingTuPin}
                            onClick={async () => {
                              setError(null);
                              setNotice(null);
                              setSavingTuPin(true);
                              try {
                                await onDeleteTuPin();
                                setNotice(
                                  'Kode PIN Tim TU dinonaktifkan. Hanya Admisi Default yang dapat mengakses Keuangan Awal Tahun.'
                                );
                              } catch (err) {
                                setError(
                                  err instanceof Error
                                    ? err.message
                                    : 'Gagal menonaktifkan PIN Tim TU.'
                                );
                              } finally {
                                setSavingTuPin(false);
                              }
                            }}
                            className="px-3 py-2 bg-white border border-red-200 text-red-700 text-xs font-semibold rounded-lg hover:bg-red-50 disabled:opacity-60 cursor-pointer shrink-0"
                          >
                            Nonaktifkan
                          </button>
                        )}
                      </div>

                      {cloudTuMembers.length > 0 && (
                        <div className="pt-2 border-t border-teal-200/80 space-y-1.5">
                          <div className="text-[11px] font-semibold text-teal-900 uppercase tracking-wide">
                            Petugas Tim TU Terhubung ({cloudTuMembers.length})
                          </div>
                          <div className="bg-white border border-teal-200 rounded-lg divide-y divide-slate-100">
                            {cloudTuMembers.map((member) => (
                              <div
                                key={member.uid}
                                className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 truncate">
                                    {member.name}
                                  </div>
                                  <div className="text-slate-500 font-mono truncate">
                                    {member.email}
                                  </div>
                                </div>
                                {onRemoveTuMember && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onRemoveTuMember(member.uid)
                                    }
                                    title="Cabut akses Tim TU ini"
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
                  ) : (
                    <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 leading-relaxed">
                      <span className="font-bold">Catatan Keuangan Awal Tahun (TU):</span> Kode PIN Tim TU &amp; akses Input Pembayaran hanya dikelola oleh Admisi Default (<span className="font-mono">{ADMISI_DEFAULT_EMAIL}</span>) dan Tim TU terverifikasi. Akun admin terdaftar tidak memiliki akses ke input pembayaran TU.
                    </div>
                  )}

                  <p className="text-xs text-slate-500 leading-relaxed pt-1">
                    Anda juga dapat mendaftarkan email Google sebagai <span className="font-semibold text-slate-700">Co-Admin</span> (bisa mengatur TA, mengganti PIN, dan mengelola admin baru jika ada panitia resign).
                  </p>

                  {onAddAdminEmail && (
                    <div className="bg-teal-50/70 border border-teal-200 rounded-lg p-3 space-y-2">
                      <div className="text-xs font-bold text-teal-900">
                        Tambah Email Admin Baru (Langsung Aktif Saat Login)
                      </div>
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
                            placeholder="Nama / Jabatan (contoh: TU Sekolah)"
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
                                  `Email admin ${added} berhasil ditambahkan. Saat login memakai email tersebut, akses admin penuh langsung aktif.`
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

                  {/* Daftar Semua Admin Aktif (Email & UID) */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                      Daftar Admin Aktif (Bisa Dicabut Jika Resign / Ganti Tugas)
                    </div>
                    <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                      {BOOTSTRAPPED_ADMIN_EMAILS.map((email) => (
                        <div
                          key={email}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs bg-slate-50/70"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">
                              Admin Awal Sistem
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
                              {item.email} · Akses Email Langsung
                            </div>
                          </div>
                          {onRemoveAdminEmail && (
                            <button
                              type="button"
                              onClick={() => onRemoveAdminEmail(item.email)}
                              title="Cabut akses admin email ini"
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
                              title="Cabut akses admin ini"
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
                        Opsi Lanjutan: Tambah Manual via ID Akun (UID)
                      </summary>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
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
                    </details>
                  )}
                </>
              ) : (
                <div className="space-y-3">
                  {hasTeamAccess ? (
                    <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
                      Akun Anda sudah terverifikasi menggunakan Kode PIN Tim PSB dan terhubung ke database bersama di semua perangkat.
                    </div>
                  ) : (
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 space-y-3">
                      <div>
                        Masukkan <span className="font-semibold">Kode PIN Tim</span> dari admin/panitia untuk langsung membuka dan mengupdate 1 database bersama tanpa menunggu verifikasi:
                      </div>
                      {onJoinWithPin && (
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={joinPinInput}
                            onChange={(e) => setJoinPinInput(e.target.value)}
                            placeholder="Ketik Kode PIN Tim..."
                            className="flex-1 min-w-[180px] px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                          />
                          <button
                            type="button"
                            disabled={joiningPin || joinPinInput.trim().length < 4}
                            onClick={async () => {
                              setError(null);
                              setNotice(null);
                              setJoiningPin(true);
                              try {
                                await onJoinWithPin(joinPinInput);
                                setJoinPinInput('');
                                setNotice(
                                  'Kode PIN benar! Semua data bersama langsung terbuka.'
                                );
                              } catch (err) {
                                setError(
                                  err instanceof Error
                                    ? err.message
                                    : 'Kode PIN salah.'
                                );
                              } finally {
                                setJoiningPin(false);
                              }
                            }}
                            className="px-3.5 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 disabled:opacity-60 cursor-pointer shrink-0"
                          >
                            {joiningPin ? 'Memverifikasi...' : 'Buka Data Tim'}
                          </button>
                        </div>
                      )}
                      {onRequestAccess && (
                        <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200">
                          <button
                            type="button"
                            disabled={requestPending || requestingAccess}
                            onClick={onRequestAccess}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 hover:underline disabled:opacity-60 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>
                              {requestingAccess
                                ? 'Mengirim...'
                                : requestPending
                                  ? 'Permintaan sudah dikirim · Menunggu Admin'
                                  : 'Atau minta ACC Admin tanpa PIN'}
                            </span>
                          </button>
                          <span className="font-mono text-[11px] text-slate-500 select-all">
                            ID: {currentUserUid || '-'}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {hasTuAccess ? (
                    <div className="p-3.5 bg-teal-50 border border-teal-200 rounded-lg text-xs text-teal-900">
                      Akun Anda sudah terverifikasi menggunakan <span className="font-semibold">PIN Khusus Tim TU</span> (Keuangan Awal Tahun &amp; Input Pembayaran aktif).
                    </div>
                  ) : (
                    onJoinWithTuPin && (
                      <div className="p-3.5 bg-teal-50/60 border border-teal-200 rounded-lg text-xs text-slate-700 space-y-2.5">
                        <div>
                          Khusus Petugas TU: masukkan <span className="font-semibold">PIN Khusus Tim TU</span> dari Admisi Default (cukup 1x di awal) untuk membuka menu Keuangan Awal Tahun &amp; Input Pembayaran:
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={joinTuPinInput}
                            onChange={(e) => setJoinTuPinInput(e.target.value)}
                            placeholder="Ketik PIN Khusus Tim TU..."
                            className="flex-1 min-w-[180px] px-3 py-2 text-xs font-mono bg-white border border-teal-300 rounded-lg focus:outline-none focus:border-teal-700"
                          />
                          <button
                            type="button"
                            disabled={
                              joiningTuPin || joinTuPinInput.trim().length < 4
                            }
                            onClick={async () => {
                              setError(null);
                              setNotice(null);
                              setJoiningTuPin(true);
                              try {
                                await onJoinWithTuPin(joinTuPinInput);
                                setJoinTuPinInput('');
                                setNotice(
                                  'PIN Tim TU terverifikasi! Menu Keuangan Awal Tahun & Input Pembayaran kini aktif.'
                                );
                              } catch (err) {
                                setError(
                                  err instanceof Error
                                    ? err.message
                                    : 'PIN Tim TU salah.'
                                );
                              } finally {
                                setJoiningTuPin(false);
                              }
                            }}
                            className="px-3.5 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 disabled:opacity-60 cursor-pointer shrink-0"
                          >
                            {joiningTuPin
                              ? 'Memverifikasi...'
                              : 'Buka Keuangan TU'}
                          </button>
                        </div>
                      </div>
                    )
                  )}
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
