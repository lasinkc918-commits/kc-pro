import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase/config';
import {
  AccentColor,
  DefaultView,
  LanguageCode,
  ThemeMode,
  UserProfile,
} from '../types/workspace';
import { clampString } from '../utils/workspaceLogic';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signingIn: boolean;
  authError: string | null;
  signInWithGoogle: (forceAccountSelect?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  updateProfileSettings: (
    updates: Partial<
      Pick<UserProfile, 'displayName' | 'theme' | 'accentColor' | 'language' | 'defaultView' | 'compactMode'>
    >
  ) => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEFAULT_PROFILE_PREFS = {
  theme: 'light' as ThemeMode,
  accentColor: 'blue' as AccentColor,
  language: 'en' as LanguageCode,
  defaultView: 'dashboard' as DefaultView,
  compactMode: false,
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Sync theme and accent color to <html>
  useEffect(() => {
    const root = document.documentElement;
    const theme = profile?.theme ?? 'light';
    const accent = profile?.accentColor ?? 'blue';
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('data-accent', accent);
  }, [profile?.theme, profile?.accentColor]);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      if (!firebaseUser) {
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      setUser(firebaseUser);
      const userPath = `users/${firebaseUser.uid}`;
      const userRef = doc(db, 'users', firebaseUser.uid);

      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const initialProfile: UserProfile = {
            ownerId: firebaseUser.uid,
            displayName: clampString(
              firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Workspace User',
              120,
              'Workspace User'
            ),
            email: clampString(firebaseUser.email || '', 254),
            photoURL: clampString(firebaseUser.photoURL || '', 1024),
            ...DEFAULT_PROFILE_PREFS,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, initialProfile);
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, userPath);
        } catch (wrapped) {
          setAuthError(
            wrapped instanceof Error ? wrapped.message : 'Unable to initialize your private workspace.'
          );
        }
      }

      unsubProfile = onSnapshot(
        userRef,
        (docSnap) => {
          if (docSnap.exists()) {
            setProfile(docSnap.data() as UserProfile);
          }
          setLoading(false);
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.GET, userPath);
          } catch (wrapped) {
            setAuthError(
              wrapped instanceof Error ? wrapped.message : 'Unable to load workspace profile.'
            );
            setLoading(false);
          }
        }
      );
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const signInWithGoogle = useCallback(async (forceAccountSelect = false) => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const provider = new GoogleAuthProvider();
      if (forceAccountSelect) {
        provider.setCustomParameters({ prompt: 'select_account' });
      }
      await signInWithPopup(auth, provider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Pop-up was blocked by your browser. Please allow pop-ups and try again.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed. Please try again.');
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
    setProfile(null);
    setUser(null);
  }, []);

  const updateProfileSettings = useCallback(
    async (
      updates: Partial<
        Pick<UserProfile, 'displayName' | 'theme' | 'accentColor' | 'language' | 'defaultView' | 'compactMode'>
      >
    ) => {
      if (!user) return;
      const userPath = `users/${user.uid}`;
      const userRef = doc(db, 'users', user.uid);
      const sanitized: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (updates.displayName !== undefined) {
        sanitized.displayName = clampString(updates.displayName.trim(), 120, 'Workspace User');
      }
      if (updates.theme !== undefined) sanitized.theme = updates.theme;
      if (updates.accentColor !== undefined) sanitized.accentColor = updates.accentColor;
      if (updates.language !== undefined) sanitized.language = updates.language;
      if (updates.defaultView !== undefined) sanitized.defaultView = updates.defaultView;
      if (updates.compactMode !== undefined) sanitized.compactMode = Boolean(updates.compactMode);

      try {
        await updateDoc(userRef, sanitized);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, userPath);
      }
    },
    [user]
  );

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        signingIn,
        authError,
        signInWithGoogle,
        logout,
        updateProfileSettings,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
