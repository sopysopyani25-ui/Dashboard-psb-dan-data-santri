import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance() {
  try {
    return initializeFirestore(
      app,
      { experimentalForceLongPolling: true },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);

export const BOOTSTRAPPED_ADMIN_EMAIL = 'sopysopyani25@gmail.com';
export const ADMISI_DEFAULT_EMAIL = 'admisihumasmedia@gmail.com';
export const BOOTSTRAPPED_ADMIN_EMAILS = [
  'sopysopyani25@gmail.com',
  'admisihumasmedia@gmail.com',
  'wildawasviah2625@gmail.com',
  'wantoroalquds@gmail.com',
] as const;

export function isAdmisiDefaultEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === ADMISI_DEFAULT_EMAIL.toLowerCase();
}

export function isBootstrappedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return BOOTSTRAPPED_ADMIN_EMAILS.some(
    (adminEmail) => adminEmail.toLowerCase() === normalized
  );
}

export function getResolvedUserEmail(
  user:
    | {
        email?: string | null;
        providerData?: Array<{ providerId?: string | null; email?: string | null }>;
      }
    | null
    | undefined
): string {
  if (!user) return '';
  const googleProvider = user.providerData?.find(
    (p) => p.providerId === 'google.com' && Boolean(p.email?.trim())
  );
  return (
    googleProvider?.email ||
    user.email ||
    user.providerData?.find((p) => Boolean(p.email?.trim()))?.email ||
    ''
  )
    .trim()
    .toLowerCase();
}

export function isTrustedGoogleUser(
  user:
    | {
        email?: string | null;
        emailVerified?: boolean | null;
        isAnonymous?: boolean | null;
        providerData?: Array<{ providerId?: string | null; email?: string | null }>;
      }
    | null
    | undefined
): boolean {
  if (!user || user.isAnonymous) return false;
  if (user.emailVerified) return true;
  const hasGoogleProvider = Boolean(
    user.providerData?.some(
      (p) => p.providerId === 'google.com' && Boolean(p.email?.trim() || user.email?.trim())
    )
  );
  return hasGoogleProvider;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatFirestoreErrorForUi(
  err: unknown,
  fallback = 'Terjadi kesalahan saat menyimpan data.'
): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  let innerError = raw;
  let operationType = '';
  let path = '';

  let authEmail = auth.currentUser?.email || '';
  let emailVerified = auth.currentUser?.emailVerified;

  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed && typeof parsed === 'object' && typeof parsed.error === 'string') {
      innerError = parsed.error;
      operationType = parsed.operationType || '';
      path = parsed.path || '';
      if (parsed.authInfo?.email) authEmail = parsed.authInfo.email;
      if (typeof parsed.authInfo?.emailVerified === 'boolean') {
        emailVerified = parsed.authInfo.emailVerified;
      }
    }
  } catch {
    // raw is already plain text
  }

  const lower = innerError.toLowerCase();
  if (
    lower.includes('missing or insufficient permissions') ||
    lower.includes('permission-denied') ||
    lower.includes('permission_denied')
  ) {
    const actionLabel =
      operationType === 'create'
        ? 'menambah'
        : operationType === 'delete'
          ? 'menghapus'
          : 'menyimpan perubahan';
    const pathSuffix = path ? ` (${path})` : '';
    const diagParts = [
      authEmail ? `akun: ${authEmail}` : null,
      typeof emailVerified === 'boolean'
        ? `verified: ${emailVerified ? 'ya' : 'tidak'}`
        : null,
      operationType ? `op: ${operationType}` : null,
    ].filter(Boolean);
    const diagSuffix = diagParts.length > 0 ? ` [${diagParts.join(', ')}]` : '';
    return `Gagal ${actionLabel} data${pathSuffix}: ditolak oleh aturan keamanan Firestore (Missing or insufficient permissions)${diagSuffix}. Pastikan aturan firestore.rules terbaru sudah aktif di Firebase project ${firebaseConfig.projectId}, dan akun Anda memiliki akses Admin/Tim.`;
  }

  return innerError.trim() || fallback;
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 1500));
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (retryError) {
        if (
          retryError instanceof Error &&
          retryError.message.includes('the client is offline')
        ) {
          console.error('Please check your Firebase configuration.');
        }
      }
    }
  }
}

testConnection();
