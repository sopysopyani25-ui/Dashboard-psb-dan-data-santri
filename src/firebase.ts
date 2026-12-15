import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const BOOTSTRAPPED_ADMIN_EMAIL = 'sopysopyani25@gmail.com';
export const ADMISI_DEFAULT_EMAIL = 'admisihumasmedia@gmail.com';
export const BOOTSTRAPPED_ADMIN_EMAILS = [
  'sopysopyani25@gmail.com',
  'admisihumasmedia@gmail.com',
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
  let authEmail = '';
  let authVerified: boolean | null = null;

  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed && typeof parsed === 'object' && typeof parsed.error === 'string') {
      innerError = parsed.error;
      operationType = parsed.operationType || '';
      path = parsed.path || '';
      authEmail = parsed.authInfo?.email || '';
      authVerified =
        typeof parsed.authInfo?.emailVerified === 'boolean'
          ? parsed.authInfo.emailVerified
          : null;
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
      authEmail ? `akun: ${authEmail}` : '',
      authVerified !== null ? `verified: ${authVerified ? 'ya' : 'tidak'}` : '',
      operationType ? `op: ${operationType}` : '',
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
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();
