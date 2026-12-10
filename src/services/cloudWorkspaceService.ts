import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  serverTimestamp,
  setDoc,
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

export const CLOUD_ADMIN_QUERY_LIMIT = limit;
