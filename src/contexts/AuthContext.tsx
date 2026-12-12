import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, isBootstrappedAdminEmail } from '../firebase';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  hasTeamAccess: boolean;
  authError: string | null;
  signingIn: boolean;
  clearAuthError: () => void;
  markPinStale: () => void;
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
    return 'Popup login diblokir browser. Izinkan popup di pengaturan browser lalu klik Masuk Google (Cloud) lagi.';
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
  const [hasTeamPin, setHasTeamPin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    let unsubAdminDoc: (() => void) | null = null;
    let unsubAdminEmailDoc: (() => void) | null = null;
    let unsubTeamMemberDoc: (() => void) | null = null;

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (unsubAdminDoc) {
        unsubAdminDoc();
        unsubAdminDoc = null;
      }
      if (unsubAdminEmailDoc) {
        unsubAdminEmailDoc();
        unsubAdminEmailDoc = null;
      }
      if (unsubTeamMemberDoc) {
        unsubTeamMemberDoc();
        unsubTeamMemberDoc = null;
      }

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
          setHasTeamPin(true);
          setAuthReady(true);
        } else {
          setAuthReady(false);
          setIsAdmin(false);
          setHasTeamPin(false);
          let uidAdmin = false;
          let emailAdmin = false;
          let pinMember = false;
          let uidChecked = false;
          let emailChecked = !emailLower;
          let pinChecked = false;

          const syncAdminState = () => {
            setIsAdmin(uidAdmin || emailAdmin);
            setHasTeamPin(pinMember);
            if (uidChecked && emailChecked && pinChecked) {
              setAuthReady(true);
            }
          };

          unsubAdminDoc = onSnapshot(
            doc(db, 'admins', currentUser.uid),
            (snap) => {
              uidAdmin = snap.exists();
              uidChecked = true;
              syncAdminState();
            },
            () => {
              uidAdmin = false;
              uidChecked = true;
              syncAdminState();
            }
          );

          if (emailLower) {
            unsubAdminEmailDoc = onSnapshot(
              doc(db, 'adminEmails', emailLower),
              (snap) => {
                emailAdmin = snap.exists();
                emailChecked = true;
                syncAdminState();
              },
              () => {
                emailAdmin = false;
                emailChecked = true;
                syncAdminState();
              }
            );
          }

          unsubTeamMemberDoc = onSnapshot(
            doc(db, 'teamMembers', currentUser.uid),
            (snap) => {
              pinMember = snap.exists();
              pinChecked = true;
              syncAdminState();
            },
            () => {
              pinMember = false;
              pinChecked = true;
              syncAdminState();
            }
          );
        }
      } else {
        setIsAdmin(false);
        setHasTeamPin(false);
        setAuthReady(true);
      }
    });

    return () => {
      if (unsubAdminDoc) unsubAdminDoc();
      if (unsubAdminEmailDoc) unsubAdminEmailDoc();
      if (unsubTeamMemberDoc) unsubTeamMemberDoc();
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

  const logout = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  const clearAuthError = () => setAuthError(null);
  const markPinStale = () => setHasTeamPin(false);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        hasTeamAccess: isAdmin || hasTeamPin,
        authError,
        signingIn,
        clearAuthError,
        markPinStale,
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
