import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getDataClient } from '@/lib/data';
import type { AuthSession } from '@/lib/data/client';
import type { Profile } from '@/types/domain';

interface AuthContextValue {
  session: AuthSession | null;
  profile: Profile | null;
  isLoading: boolean;
  isDark: boolean;
  toggleDark: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: {
    email: string;
    password: string;
    displayName: string;
    institution?: string;
  }) => Promise<{ needsEmailConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const dataClient = getDataClient();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDark, setIsDark] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.localStorage.getItem('lamplit_dark_mode') === 'true';
    }
    return false;
  });

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', isDark);
      window.localStorage.setItem('lamplit_dark_mode', String(isDark));
    }
  }, [isDark]);

  const loadSession = useCallback(async () => {
    setIsLoading(true);
    try {
      const current = await dataClient.getSession();
      setSession(current);
      if (current) {
        const prof = await dataClient.getProfile(current.userId);
        setProfile(prof);
      } else {
        setProfile(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, [dataClient]);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  const signIn = async (email: string, password: string) => {
    const res = await dataClient.signIn(email, password);
    setSession(res.session);
    setProfile(res.profile);
  };

  const signUp = async (input: {
    email: string;
    password: string;
    displayName: string;
    institution?: string;
  }): Promise<{ needsEmailConfirmation?: boolean }> => {
    const res = await dataClient.signUp(input);
    if (res.needsEmailConfirmation || !res.session) {
      setSession(null);
      setProfile(null);
      return { needsEmailConfirmation: true };
    }
    setSession(res.session);
    setProfile(res.profile);
    return { needsEmailConfirmation: false };
  };

  const signOut = async () => {
    await dataClient.signOut();
    setSession(null);
    setProfile(null);
  };

  const refreshProfile = async () => {
    if (!session) return;
    const prof = await dataClient.getProfile(session.userId);
    setProfile(prof);
  };

  const toggleDark = () => setIsDark((prev) => !prev);

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        isLoading,
        isDark,
        toggleDark,
        signIn,
        signUp,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
