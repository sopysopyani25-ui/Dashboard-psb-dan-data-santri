import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_ACADEMIC_YEAR, PRESET_ACADEMIC_YEARS } from '../types/psb';
import {
  AcademicYearConfig,
  hasSavedAcademicYearConfig,
  loadAcademicYearConfig,
  saveAcademicYearConfig,
  sortAcademicYears,
} from './academicYearService';
import {
  PsbQuotaTargets,
  readAllTargetsMap,
  saveAllTargetsMap,
} from './quotaService';
import {
  loadRombelConfig,
  RombelConfig,
  sanitizeRombelConfig,
  saveRombelConfig,
} from './rombelService';
import {
  loadTuTariffs,
  sanitizeTuTariffConfig,
  saveTuTariffs,
  TuTariffConfig,
} from './tuFinanceService';

export interface CloudAdminMember {
  uid: string;
  email: string;
  name: string;
}

export interface CloudAccessRequest {
  uid: string;
  email: string;
  name: string;
}

export interface CloudAdminEmail {
  email: string;
  name: string;
  addedBy: string;
}

export interface CloudTeamPinInfo {
  displayPin: string;
  pinHash: string;
  updatedBy: string;
}

export interface CloudTeamMember {
  uid: string;
  email: string;
  name: string;
}

export type CloudTuPinInfo = CloudTeamPinInfo;
export type CloudTuMember = CloudTeamMember;

const SHARED_SETTINGS_PATH = 'workspaceSettings/shared';

export function subscribeCloudWorkspaceSettings(
  onUpdate: (
    taConfig: AcademicYearConfig,
    quotasMap: Record<string, PsbQuotaTargets>,
    tuTariffs: TuTariffConfig,
    rombelConfig: RombelConfig
  ) => void
) {
  const ref = doc(db, 'workspaceSettings', 'shared');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as {
        yearsJson?: string;
        activeYear?: string;
        teamName?: string;
        quotasJson?: string;
        tuTariffs?: Partial<TuTariffConfig>;
        rombelConfigJson?: string;
      };
      try {
        const parsedYears = data.yearsJson
          ? (JSON.parse(data.yearsJson) as string[])
          : PRESET_ACADEMIC_YEARS;
        const years = sortAcademicYears([
          ...PRESET_ACADEMIC_YEARS,
          ...(Array.isArray(parsedYears) ? parsedYears : []),
        ]);
        const remoteActiveYear =
          data.activeYear &&
          (data.activeYear === 'ALL' || years.includes(data.activeYear))
            ? data.activeYear
            : DEFAULT_ACADEMIC_YEAR;
        const localSaved = hasSavedAcademicYearConfig()
          ? loadAcademicYearConfig()
          : null;
        const activeYear =
          localSaved &&
          (localSaved.activeYear === 'ALL' || years.includes(localSaved.activeYear))
            ? localSaved.activeYear
            : remoteActiveYear;
        const savedTa = saveAcademicYearConfig({
          years,
          activeYear,
          teamName: data.teamName || 'Tim Panitia PSB',
        });

        let quotasMap = readAllTargetsMap();
        if (data.quotasJson) {
          const parsedQuotas = JSON.parse(data.quotasJson) as Record<
            string,
            Partial<PsbQuotaTargets>
          >;
          quotasMap = saveAllTargetsMap(parsedQuotas);
        }

        const tuTariffs = data.tuTariffs
          ? saveTuTariffs(data.tuTariffs)
          : loadTuTariffs();

        let rombelConfig = loadRombelConfig();
        if (data.rombelConfigJson) {
          const parsedRombel = JSON.parse(data.rombelConfigJson);
          rombelConfig = saveRombelConfig(parsedRombel);
        }

        onUpdate(savedTa, quotasMap, tuTariffs, rombelConfig);
      } catch {
        // Ignore malformed JSON gracefully
      }
    },
    () => {
      // Non-fatal if doc doesn't exist yet
    }
  );
}

export async function saveCloudWorkspaceSettings(
  taConfig: AcademicYearConfig,
  quotasMap?: Record<string, PsbQuotaTargets>,
  tuTariffs?: TuTariffConfig,
  rombelConfig?: RombelConfig
): Promise<void> {
  const cleanYears = sortAcademicYears([
    ...PRESET_ACADEMIC_YEARS,
    ...taConfig.years,
  ]);
  const yearsJson = JSON.stringify(cleanYears).slice(0, 500);
  const activeYear =
    taConfig.activeYear === 'ALL' || cleanYears.includes(taConfig.activeYear)
      ? taConfig.activeYear
      : DEFAULT_ACADEMIC_YEAR;
  const teamName = (taConfig.teamName || 'Tim Panitia PSB').trim().slice(0, 80);
  const quotasJson = JSON.stringify(quotasMap || readAllTargetsMap()).slice(
    0,
    4000
  );

  const payload: Record<string, unknown> = {
    yearsJson,
    activeYear,
    teamName,
    quotasJson,
    updatedAt: serverTimestamp(),
  };

  if (tuTariffs !== undefined) {
    payload.tuTariffs = sanitizeTuTariffConfig(tuTariffs);
  }
  if (rombelConfig !== undefined) {
    payload.rombelConfigJson = JSON.stringify(
      sanitizeRombelConfig(rombelConfig)
    ).slice(0, 12000);
  }

  try {
    await setDoc(doc(db, 'workspaceSettings', 'shared'), payload, {
      merge: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SHARED_SETTINGS_PATH);
  }
}

export async function saveCloudTuTariffs(
  taConfig: AcademicYearConfig,
  tuTariffs: TuTariffConfig
): Promise<void> {
  const cleanTariffs = sanitizeTuTariffConfig(tuTariffs);
  const ref = doc(db, 'workspaceSettings', 'shared');
  try {
    await updateDoc(ref, {
      tuTariffs: cleanTariffs,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('not-found') || msg.includes('no document to update')) {
      await saveCloudWorkspaceSettings(taConfig, undefined, cleanTariffs);
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, SHARED_SETTINGS_PATH);
  }
}

export async function saveCloudRombelConfig(
  taConfig: AcademicYearConfig,
  rombelConfig: RombelConfig
): Promise<void> {
  const clean = sanitizeRombelConfig(rombelConfig);
  const rombelConfigJson = JSON.stringify(clean).slice(0, 12000);
  const ref = doc(db, 'workspaceSettings', 'shared');
  try {
    await updateDoc(ref, {
      rombelConfigJson,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('not-found') || msg.includes('no document to update')) {
      await saveCloudWorkspaceSettings(taConfig, undefined, undefined, clean);
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, SHARED_SETTINGS_PATH);
  }
}

export function subscribeCloudAdmins(
  onData: (members: CloudAdminMember[]) => void
) {
  return onSnapshot(
    collection(db, 'admins'),
    (snap) => {
      const rows: CloudAdminMember[] = snap.docs.map((d) => {
        const data = d.data() as { email?: string; name?: string };
        return {
          uid: d.id,
          email: data.email || '-',
          name: data.name || 'Panitia Admin',
        };
      });
      onData(rows);
    },
    () => {
      onData([]);
    }
  );
}

export async function addCloudAdminMember(input: {
  uid: string;
  email: string;
  name: string;
}): Promise<void> {
  const cleanUid = input.uid.trim();
  if (!/^[a-zA-Z0-9_-]{3,128}$/.test(cleanUid)) {
    throw new Error('ID Akun Google (UID) tidak valid.');
  }
  const cleanEmail = input.email.trim().slice(0, 150);
  const cleanName = input.name.trim().slice(0, 120);
  if (cleanEmail.length < 3 || cleanName.length < 1) {
    throw new Error('Nama dan email petugas wajib diisi.');
  }
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      email: cleanEmail,
      name: cleanName,
      role: 'admin',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `admins/${cleanUid}`
    );
  }
}

export async function removeCloudAdminMember(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
  }
}

// --- 1-Click Access Requests for Teammates ---
export function subscribeOwnAccessRequest(
  uid: string,
  onStatus: (pending: boolean) => void
) {
  return onSnapshot(
    doc(db, 'accessRequests', uid),
    (snap) => onStatus(snap.exists()),
    () => onStatus(false)
  );
}

export async function requestCloudTeamAccess(input: {
  uid: string;
  email: string;
  name: string;
}): Promise<void> {
  const cleanUid = input.uid.trim();
  const cleanEmail = (input.email || 'tim@pesantren.id').trim().slice(0, 150);
  const cleanName = (input.name || cleanEmail).trim().slice(0, 120);
  try {
    await setDoc(doc(db, 'accessRequests', cleanUid), {
      uid: cleanUid,
      email: cleanEmail,
      name: cleanName,
      requestedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `accessRequests/${cleanUid}`
    );
  }
}

export function subscribeCloudAccessRequests(
  onData: (requests: CloudAccessRequest[]) => void
) {
  return onSnapshot(
    collection(db, 'accessRequests'),
    (snap) => {
      const rows: CloudAccessRequest[] = snap.docs.map((d) => {
        const data = d.data() as {
          uid?: string;
          email?: string;
          name?: string;
        };
        return {
          uid: data.uid || d.id,
          email: data.email || '-',
          name: data.name || 'Anggota Tim',
        };
      });
      onData(rows);
    },
    () => onData([])
  );
}

export async function approveCloudAccessRequest(
  req: CloudAccessRequest
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'admins', req.uid), {
      email: req.email.slice(0, 150),
      name: req.name.slice(0, 120),
      role: 'admin',
      createdAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'accessRequests', req.uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `admins/${req.uid}`
    );
  }
}

export async function rejectCloudAccessRequest(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'accessRequests', uid));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `accessRequests/${uid}`
    );
  }
}

// --- Pre-approved Admin Emails (No Request Needed on Login) ---
const EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

export function subscribeCloudAdminEmails(
  onData: (emails: CloudAdminEmail[]) => void
) {
  return onSnapshot(
    collection(db, 'adminEmails'),
    (snap) => {
      const rows: CloudAdminEmail[] = snap.docs.map((d) => {
        const data = d.data() as {
          email?: string;
          name?: string;
          addedBy?: string;
        };
        return {
          email: data.email || d.id,
          name: data.name || 'Admin Sekolah',
          addedBy: data.addedBy || '-',
        };
      });
      onData(rows);
    },
    () => onData([])
  );
}

export async function addCloudAdminEmail(input: {
  email: string;
  name: string;
  addedBy: string;
}): Promise<void> {
  const cleanEmail = input.email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(cleanEmail) || cleanEmail.length > 150) {
    throw new Error('Masukkan alamat email Google yang valid (contoh: panitia@gmail.com).');
  }
  const cleanName = (input.name || cleanEmail.split('@')[0]).trim().slice(0, 120);
  if (cleanName.length < 1) {
    throw new Error('Nama / jabatan admin wajib diisi.');
  }
  const cleanAddedBy = (input.addedBy || 'admin').trim().slice(0, 150);

  try {
    await setDoc(doc(db, 'adminEmails', cleanEmail), {
      email: cleanEmail,
      name: cleanName,
      addedBy: cleanAddedBy,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `adminEmails/${cleanEmail}`
    );
  }
}

export async function removeCloudAdminEmail(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  try {
    await deleteDoc(doc(db, 'adminEmails', cleanEmail));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `adminEmails/${cleanEmail}`
    );
  }
}

// --- Team PIN Access (Instant Verification Without Admin Approval) ---
async function hashTeamPin(rawPin: string): Promise<string> {
  const normalized = `UQ-TEAM-PIN:${rawPin.trim()}`;
  const encoded = new TextEncoder().encode(normalized);
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const buf = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  throw new Error('Browser tidak mendukung enkripsi PIN (Web Crypto API).');
}

export function subscribeTeamPinSecret(
  onData: (info: CloudTeamPinInfo | null) => void
) {
  return onSnapshot(
    doc(db, 'workspaceSecret', 'teamPin'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as {
        displayPin?: string;
        pinHash?: string;
        updatedBy?: string;
      };
      onData({
        displayPin: data.displayPin || '',
        pinHash: data.pinHash || '',
        updatedBy: data.updatedBy || '-',
      });
    },
    () => onData(null)
  );
}

export async function saveTeamPinSecret(input: {
  pin: string;
  updatedBy: string;
}): Promise<void> {
  const cleanPin = input.pin.trim();
  if (cleanPin.length < 4 || cleanPin.length > 32) {
    throw new Error('Kode PIN Tim minimal 4 karakter dan maksimal 32 karakter.');
  }
  const pinHash = await hashTeamPin(cleanPin);
  const cleanUpdatedBy = (input.updatedBy || 'admin').trim().slice(0, 150);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'workspaceSecret', 'teamPin'), {
      pinHash,
      displayPin: cleanPin,
      updatedBy: cleanUpdatedBy,
      updatedAt: serverTimestamp(),
    });
    // Revoke any outdated PIN member docs so old holders must re-enter the new PIN
    const existingMembers = await getDocs(collection(db, 'teamMembers'));
    existingMembers.docs.forEach((memberDoc) => {
      const mData = memberDoc.data() as { pinHash?: string };
      if (mData.pinHash !== pinHash) {
        batch.delete(memberDoc.ref);
      }
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      'workspaceSecret/teamPin'
    );
  }
}

export async function deleteTeamPinSecret(): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'workspaceSecret', 'teamPin'));
    const existingMembers = await getDocs(collection(db, 'teamMembers'));
    existingMembers.docs.forEach((memberDoc) => {
      batch.delete(memberDoc.ref);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      'workspaceSecret/teamPin'
    );
  }
}

export function subscribeCloudTeamMembers(
  onData: (members: CloudTeamMember[]) => void
) {
  return onSnapshot(
    collection(db, 'teamMembers'),
    (snap) => {
      const rows: CloudTeamMember[] = snap.docs.map((d) => {
        const data = d.data() as { email?: string; name?: string };
        return {
          uid: d.id,
          email: data.email || '-',
          name: data.name || 'Anggota Tim',
        };
      });
      onData(rows);
    },
    () => onData([])
  );
}

export async function removeCloudTeamMember(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'teamMembers', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `teamMembers/${uid}`);
  }
}

export async function joinWithTeamPin(input: {
  uid: string;
  email: string;
  name: string;
  pin: string;
}): Promise<void> {
  const cleanPin = input.pin.trim();
  if (cleanPin.length < 4) {
    throw new Error('Masukkan Kode PIN Tim minimal 4 karakter.');
  }
  const pinHash = await hashTeamPin(cleanPin);
  const cleanUid = input.uid.trim();
  const cleanEmail = (input.email || 'tim@pesantren.id').trim().slice(0, 150);
  const cleanName = (input.name || cleanEmail).trim().slice(0, 120);

  try {
    await setDoc(doc(db, 'teamMembers', cleanUid), {
      uid: cleanUid,
      email: cleanEmail,
      name: cleanName,
      pinHash,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    if (
      raw.toLowerCase().includes('permission') ||
      raw.toLowerCase().includes('insufficient')
    ) {
      throw new Error(
        'Kode PIN salah atau belum dibuat oleh admin. Pastikan huruf/angka PIN sesuai.'
      );
    }
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `teamMembers/${cleanUid}`
    );
  }
}

// --- Tim TU PIN Access (Keuangan Awal Tahun & Input Pembayaran — Admisi Default Only) ---
async function hashTuPin(rawPin: string): Promise<string> {
  const normalized = `UQ-TU-PIN:${rawPin.trim()}`;
  const encoded = new TextEncoder().encode(normalized);
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const buf = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  throw new Error('Browser tidak mendukung enkripsi PIN (Web Crypto API).');
}

export function subscribeTuPinSecret(
  onData: (info: CloudTuPinInfo | null) => void
) {
  return onSnapshot(
    doc(db, 'workspaceSecret', 'tuPin'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as {
        displayPin?: string;
        pinHash?: string;
        updatedBy?: string;
      };
      onData({
        displayPin: data.displayPin || '',
        pinHash: data.pinHash || '',
        updatedBy: data.updatedBy || '-',
      });
    },
    () => onData(null)
  );
}

export async function saveTuPinSecret(input: {
  pin: string;
  updatedBy: string;
}): Promise<void> {
  const cleanPin = input.pin.trim();
  if (cleanPin.length < 4 || cleanPin.length > 32) {
    throw new Error('Kode PIN Tim TU minimal 4 karakter dan maksimal 32 karakter.');
  }
  const pinHash = await hashTuPin(cleanPin);
  const cleanUpdatedBy = (input.updatedBy || 'admisihumasmedia@gmail.com')
    .trim()
    .slice(0, 150);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'workspaceSecret', 'tuPin'), {
      pinHash,
      displayPin: cleanPin,
      updatedBy: cleanUpdatedBy,
      updatedAt: serverTimestamp(),
    });
    const existingMembers = await getDocs(collection(db, 'tuMembers'));
    existingMembers.docs.forEach((memberDoc) => {
      const mData = memberDoc.data() as { pinHash?: string };
      if (mData.pinHash !== pinHash) {
        batch.delete(memberDoc.ref);
      }
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      'workspaceSecret/tuPin'
    );
  }
}

export async function deleteTuPinSecret(): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'workspaceSecret', 'tuPin'));
    const existingMembers = await getDocs(collection(db, 'tuMembers'));
    existingMembers.docs.forEach((memberDoc) => {
      batch.delete(memberDoc.ref);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      'workspaceSecret/tuPin'
    );
  }
}

export function subscribeCloudTuMembers(
  onData: (members: CloudTuMember[]) => void
) {
  return onSnapshot(
    collection(db, 'tuMembers'),
    (snap) => {
      const rows: CloudTuMember[] = snap.docs.map((d) => {
        const data = d.data() as { email?: string; name?: string };
        return {
          uid: d.id,
          email: data.email || '-',
          name: data.name || 'Tim TU',
        };
      });
      onData(rows);
    },
    () => onData([])
  );
}

export async function removeCloudTuMember(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tuMembers', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tuMembers/${uid}`);
  }
}

export async function joinWithTuPin(input: {
  uid: string;
  email: string;
  name: string;
  pin: string;
}): Promise<void> {
  const cleanPin = input.pin.trim();
  if (cleanPin.length < 4) {
    throw new Error('Masukkan Kode PIN Tim TU minimal 4 karakter.');
  }
  const pinHash = await hashTuPin(cleanPin);
  const cleanUid = input.uid.trim();
  const cleanEmail = (input.email || 'tu@pesantren.id').trim().slice(0, 150);
  const cleanName = (input.name || cleanEmail).trim().slice(0, 120);

  try {
    await setDoc(doc(db, 'tuMembers', cleanUid), {
      uid: cleanUid,
      email: cleanEmail,
      name: cleanName,
      pinHash,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    if (
      raw.toLowerCase().includes('permission') ||
      raw.toLowerCase().includes('insufficient')
    ) {
      throw new Error(
        'Kode PIN Tim TU salah, belum dibuat Admisi Default, atau akun Anda terdaftar sebagai Admin non-TU.'
      );
    }
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `tuMembers/${cleanUid}`
    );
  }
}

// --- Report Access PIN (4-6 Digits for Non-Admin Read-Only Viewers) ---
export const DEFAULT_REPORT_PIN = '2026';

export interface CloudReportPinInfo {
  displayPin: string;
  pinHash: string;
  updatedBy: string;
  isDefault: boolean;
}

export interface CloudReportViewer {
  uid: string;
  email: string;
  name: string;
}

export async function hashReportPin(rawPin: string): Promise<string> {
  const normalized = `UQ-REPORT-PIN:${rawPin.trim()}`;
  const encoded = new TextEncoder().encode(normalized);
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const buf = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  throw new Error('Browser tidak mendukung enkripsi PIN (Web Crypto API).');
}

export function subscribeReportPinSecret(
  onData: (info: CloudReportPinInfo) => void
) {
  let cancelled = false;
  return onSnapshot(
    doc(db, 'workspaceSecret', 'reportPin'),
    async (snap) => {
      if (snap.exists()) {
        const data = snap.data() as {
          displayPin?: string;
          pinHash?: string;
          updatedBy?: string;
        };
        const cleanPin = (data.displayPin || '').trim();
        if (/^[A-Za-z0-9]{4,6}$/.test(cleanPin)) {
          const pinHash =
            data.pinHash || (await hashReportPin(cleanPin).catch(() => ''));
          if (!cancelled) {
            onData({
              displayPin: cleanPin,
              pinHash,
              updatedBy: data.updatedBy || 'Admin',
              isDefault: false,
            });
          }
          return;
        }
      }

      const defaultHash = await hashReportPin(DEFAULT_REPORT_PIN).catch(
        () => ''
      );
      if (!cancelled) {
        onData({
          displayPin: DEFAULT_REPORT_PIN,
          pinHash: defaultHash,
          updatedBy: 'Bawaan Sistem',
          isDefault: true,
        });
      }
    },
    async () => {
      const defaultHash = await hashReportPin(DEFAULT_REPORT_PIN).catch(
        () => ''
      );
      if (!cancelled) {
        onData({
          displayPin: DEFAULT_REPORT_PIN,
          pinHash: defaultHash,
          updatedBy: 'Bawaan Sistem',
          isDefault: true,
        });
      }
    }
  );
}

export async function saveReportPinSecret(input: {
  pin: string;
  updatedBy: string;
}): Promise<void> {
  const cleanPin = input.pin.trim();
  if (!/^[A-Za-z0-9]{4,6}$/.test(cleanPin)) {
    throw new Error(
      'PIN Akses Laporan harus berupa 4 sampai 6 karakter (angka atau huruf tanpa spasi, contoh: 2026).'
    );
  }
  const pinHash = await hashReportPin(cleanPin);
  const cleanUpdatedBy = (input.updatedBy || 'Admin').trim().slice(0, 150);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'workspaceSecret', 'reportPin'), {
      pinHash,
      displayPin: cleanPin,
      updatedBy: cleanUpdatedBy,
      updatedAt: serverTimestamp(),
    });
    // Revoke outdated viewer sessions so non-admins must enter the new PIN
    const existingViewers = await getDocs(collection(db, 'reportViewers'));
    existingViewers.docs.forEach((viewerDoc) => {
      const vData = viewerDoc.data() as { pinHash?: string };
      if (vData.pinHash !== pinHash) {
        batch.delete(viewerDoc.ref);
      }
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      'workspaceSecret/reportPin'
    );
  }
}

export function subscribeReportViewers(
  onData: (viewers: CloudReportViewer[]) => void
) {
  return onSnapshot(
    collection(db, 'reportViewers'),
    (snap) => {
      const rows: CloudReportViewer[] = snap.docs.map((d) => {
        const data = d.data() as { email?: string; name?: string };
        return {
          uid: d.id,
          email: data.email || '-',
          name: data.name || 'Pengunjung Laporan',
        };
      });
      onData(rows);
    },
    () => onData([])
  );
}

export async function removeReportViewer(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reportViewers', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reportViewers/${uid}`);
  }
}

export async function verifyReportViewerPin(input: {
  uid: string;
  email: string;
  name: string;
  pin: string;
}): Promise<void> {
  const cleanPin = input.pin.trim();
  if (!/^[A-Za-z0-9]{4,6}$/.test(cleanPin)) {
    throw new Error(
      'Masukkan PIN Akses Laporan berupa 4–6 karakter (angka atau huruf tanpa spasi).'
    );
  }

  let expectedHash = '';
  try {
    const secretSnap = await getDoc(doc(db, 'workspaceSecret', 'reportPin'));
    if (secretSnap.exists()) {
      const data = secretSnap.data() as {
        pinHash?: string;
        displayPin?: string;
      };
      if (data.pinHash) {
        expectedHash = data.pinHash;
      } else if (data.displayPin) {
        expectedHash = await hashReportPin(data.displayPin);
      }
    }
  } catch {
    // Fall back to default PIN check if read fails unexpectedly
  }

  if (!expectedHash) {
    expectedHash = await hashReportPin(DEFAULT_REPORT_PIN);
  }

  const enteredHash = await hashReportPin(cleanPin);
  if (enteredHash !== expectedHash) {
    throw new Error(
      'PIN Akses Laporan salah. Akses ditolak — silakan hubungi Admin untuk PIN terbaru.'
    );
  }

  const cleanUid = input.uid.trim();
  const cleanEmail = (input.email || 'viewer@pesantren.id')
    .trim()
    .slice(0, 150);
  const cleanName = (input.name || cleanEmail).trim().slice(0, 120);

  try {
    await setDoc(doc(db, 'reportViewers', cleanUid), {
      uid: cleanUid,
      email: cleanEmail,
      name: cleanName,
      pinHash: enteredHash,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `reportViewers/${cleanUid}`
    );
  }
}

export async function revokeReportViewerSession(uid: string): Promise<void> {
  const cleanUid = uid.trim();
  if (!cleanUid) return;
  try {
    await deleteDoc(doc(db, 'reportViewers', cleanUid));
  } catch {
    // Best-effort cleanup on logout
  }
}

export const CLOUD_ADMIN_QUERY_LIMIT = limit;

