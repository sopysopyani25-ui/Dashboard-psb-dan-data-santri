import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_ACADEMIC_YEAR, PRESET_ACADEMIC_YEARS } from '../types/psb';
import {
  AcademicYearConfig,
  saveAcademicYearConfig,
  sortAcademicYears,
} from './academicYearService';
import {
  PsbQuotaTargets,
  readAllTargetsMap,
  saveAllTargetsMap,
} from './quotaService';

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

const SHARED_SETTINGS_PATH = 'workspaceSettings/shared';

export function subscribeCloudWorkspaceSettings(
  onUpdate: (
    taConfig: AcademicYearConfig,
    quotasMap: Record<string, PsbQuotaTargets>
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
      };
      try {
        const parsedYears = data.yearsJson
          ? (JSON.parse(data.yearsJson) as string[])
          : PRESET_ACADEMIC_YEARS;
        const years = sortAcademicYears([
          ...PRESET_ACADEMIC_YEARS,
          ...(Array.isArray(parsedYears) ? parsedYears : []),
        ]);
        const activeYear =
          data.activeYear &&
          (data.activeYear === 'ALL' || years.includes(data.activeYear))
            ? data.activeYear
            : DEFAULT_ACADEMIC_YEAR;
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

        onUpdate(savedTa, quotasMap);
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
  quotasMap?: Record<string, PsbQuotaTargets>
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

  try {
    await setDoc(doc(db, 'workspaceSettings', 'shared'), {
      yearsJson,
      activeYear,
      teamName,
      quotasJson,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SHARED_SETTINGS_PATH);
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

export const CLOUD_ADMIN_QUERY_LIMIT = limit;
