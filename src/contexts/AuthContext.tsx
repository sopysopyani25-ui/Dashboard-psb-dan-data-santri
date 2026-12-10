import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, db } from '../firebase';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  authError: string | null;
  signingIn: boolean;
  clearAuthError: () => void;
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
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    let unsubAdminDoc: (() => void) | null = null;

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (unsubAdminDoc) {
        unsubAdminDoc();
        unsubAdminDoc = null;
      }

      setUser(currentUser);

      if (currentUser && currentUser.emailVerified) {
        if (currentUser.email === BOOTSTRAPPED_ADMIN_EMAIL) {
          setIsAdmin(true);
          setAuthReady(true);
        } else {
          // Real-time listener so approval by main admin takes effect immediately without refresh
          unsubAdminDoc = onSnapshot(
            doc(db, 'admins', currentUser.uid),
            (snap) => {
              setIsAdmin(snap.exists());
              setAuthReady(true);
            },
            () => {
              setIsAdmin(false);
              setAuthReady(true);
            }
          );
        }
      } else {
        setIsAdmin(false);
        setAuthReady(true);
      }
    });

    return () => {
      if (unsubAdminDoc) unsubAdminDoc();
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

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        authError,
        signingIn,
        clearAuthError,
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
