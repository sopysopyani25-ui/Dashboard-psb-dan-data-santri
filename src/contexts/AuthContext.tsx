import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  auth,
  db,
  isAdmisiDefaultEmail,
  isBootstrappedAdminEmail,
} from '../firebase';
import {
  DEFAULT_REPORT_PIN,
  hashReportPin,
  revokeReportViewerSession,
  verifyReportViewerPin,
} from '../services/cloudWorkspaceService';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  isViewer: boolean;
  isAdmisiDefault: boolean;
  hasTeamAccess: boolean;
  hasTuAccess: boolean;
  authError: string | null;
  signingIn: boolean;
  clearAuthError: () => void;
  verifyReportPin: (pin: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function formatAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/unauthorized-domain')) {
    const host =
      typeof window !== 'undefined' ? window.location.hostname : 'domain-anda';
    return `Domain "${host}" belum didaftarkan di Firebase Console. Buka console.firebase.google.com → project gen-lang-client-0452028653 → Authentication → Settings → Authorized domains → Add domain → masukkan "${host}".`;
  }
  if (raw.includes('auth/popup-blocked')) {
    return 'Popup login diblokir browser. Izinkan popup di pengaturan browser lalu klik Masuk dengan Google lagi.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Login Google dibatalkan sebelum selesai.';
  }
  return raw || 'Gagal masuk dengan akun Google.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isViewerVerified, setIsViewerVerified] = useState(false);
  const [isAdmisiDefault, setIsAdmisiDefault] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let unsubAdminDoc: (() => void) | null = null;
    let unsubAdminEmailDoc: (() => void) | null = null;
    let unsubReportPinDoc: (() => void) | null = null;
    let unsubViewerDoc: (() => void) | null = null;

    const cleanupSubs = () => {
      if (unsubAdminDoc) {
        unsubAdminDoc();
        unsubAdminDoc = null;
      }
      if (unsubAdminEmailDoc) {
        unsubAdminEmailDoc();
        unsubAdminEmailDoc = null;
      }
      if (unsubReportPinDoc) {
        unsubReportPinDoc();
        unsubReportPinDoc = null;
      }
      if (unsubViewerDoc) {
        unsubViewerDoc();
        unsubViewerDoc = null;
      }
    };

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      cleanupSubs();
      setUser(currentUser);

      if (currentUser && currentUser.emailVerified) {
        const emailLower = (
          currentUser.email ||
          currentUser.providerData?.[0]?.email ||
          ''
        )
          .trim()
          .toLowerCase();

        if (isBootstrappedAdminEmail(emailLower)) {
          setIsAdmin(true);
          setIsAdmisiDefault(isAdmisiDefaultEmail(emailLower));
          setIsViewerVerified(false);
          setAuthReady(true);
          return;
        }

        setAuthReady(false);
        setIsAdmin(false);
        setIsAdmisiDefault(false);
        setIsViewerVerified(false);

        let uidAdmin = false;
        let emailAdmin = false;
        let activeReportPinHash = '';
        let defaultPinHash = '';
        let viewerPinHash = '';
        let uidChecked = false;
        let emailChecked = !emailLower;
        let reportPinChecked = false;
        let viewerChecked = false;

        const syncState = () => {
          if (cancelled) return;
          const adminFlag = uidAdmin || emailAdmin;
          const expectedHash = activeReportPinHash || defaultPinHash;
          const pinOk = Boolean(
            expectedHash && viewerPinHash && viewerPinHash === expectedHash
          );
          setIsAdmin(adminFlag);
          setIsAdmisiDefault(false);
          setIsViewerVerified(!adminFlag && pinOk);
          if (
            uidChecked &&
            emailChecked &&
            reportPinChecked &&
            viewerChecked
          ) {
            setAuthReady(true);
          }
        };

        hashReportPin(DEFAULT_REPORT_PIN)
          .then((hash) => {
            defaultPinHash = hash;
            syncState();
          })
          .catch(() => {
            defaultPinHash = '';
            syncState();
          });

        unsubAdminDoc = onSnapshot(
          doc(db, 'admins', currentUser.uid),
          (snap) => {
            uidAdmin = snap.exists();
            uidChecked = true;
            syncState();
          },
          () => {
            uidAdmin = false;
            uidChecked = true;
            syncState();
          }
        );

        if (emailLower) {
          unsubAdminEmailDoc = onSnapshot(
            doc(db, 'adminEmails', emailLower),
            (snap) => {
              emailAdmin = snap.exists();
              emailChecked = true;
              syncState();
            },
            () => {
              emailAdmin = false;
              emailChecked = true;
              syncState();
            }
          );
        }

        unsubReportPinDoc = onSnapshot(
          doc(db, 'workspaceSecret', 'reportPin'),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data() as {
                pinHash?: string;
                displayPin?: string;
              };
              if (data.pinHash) {
                activeReportPinHash = data.pinHash;
              } else if (data.displayPin) {
                hashReportPin(data.displayPin)
                  .then((h) => {
                    activeReportPinHash = h;
                    syncState();
                  })
                  .catch(() => {});
              } else {
                activeReportPinHash = '';
              }
            } else {
              activeReportPinHash = '';
            }
            reportPinChecked = true;
            syncState();
          },
          () => {
            activeReportPinHash = '';
            reportPinChecked = true;
            syncState();
          }
        );

        unsubViewerDoc = onSnapshot(
          doc(db, 'reportViewers', currentUser.uid),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data() as { pinHash?: string };
              viewerPinHash = data.pinHash || '';
            } else {
              viewerPinHash = '';
            }
            viewerChecked = true;
            syncState();
          },
          () => {
            viewerPinHash = '';
            viewerChecked = true;
            syncState();
          }
        );
      } else {
        setIsAdmin(false);
        setIsAdmisiDefault(false);
        setIsViewerVerified(false);
        setAuthReady(true);
      }
    });

    return () => {
      cancelled = true;
      cleanupSubs();
      unsubscribe();
    };
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const verifyReportPin = async (pin: string) => {
    if (!user || !user.emailVerified) {
      throw new Error('Silakan login dengan akun Google terlebih dahulu.');
    }
    await verifyReportViewerPin({
      uid: user.uid,
      email: user.email || user.providerData?.[0]?.email || '',
      name: user.displayName || user.email || 'Pengunjung Laporan',
      pin,
    });
    setIsViewerVerified(true);
  };

  const logout = async () => {
    setAuthError(null);
    const currentUid = auth.currentUser?.uid;
    if (currentUid && !isAdmin) {
      await revokeReportViewerSession(currentUid);
    }
    setIsViewerVerified(false);
    await signOut(auth);
  };

  const clearAuthError = () => setAuthError(null);
  const isViewer = Boolean(
    authReady && user && user.emailVerified && !isAdmin && isViewerVerified
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        isViewer,
        isAdmisiDefault,
        hasTeamAccess: isAdmin,
        hasTuAccess: isAdmin,
        authError,
        signingIn,
        clearAuthError,
        verifyReportPin,
        signInWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
