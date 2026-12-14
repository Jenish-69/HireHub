import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authStorageKey, type AuthResponse, type AuthSession, type User } from './auth';
import { AuthContext } from './AuthContext';

function readStoredSession(): AuthSession | null {
  const stored = sessionStorage.getItem(authStorageKey);
  if (!stored) return null;

  try {
    const value: unknown = JSON.parse(stored);
    if (
      !value ||
      typeof value !== 'object' ||
      !('accessToken' in value) ||
      typeof value.accessToken !== 'string' ||
      !('expiresAt' in value) ||
      typeof value.expiresAt !== 'number' ||
      !('user' in value) ||
      typeof value.user !== 'object' ||
      value.user === null
    ) {
      sessionStorage.removeItem(authStorageKey);
      return null;
    }
    if (value.expiresAt <= Date.now()) {
      sessionStorage.removeItem(authStorageKey);
      return null;
    }
    return value as AuthSession;
  } catch {
    sessionStorage.removeItem(authStorageKey);
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(readStoredSession);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    sessionStorage.removeItem(authStorageKey);
    setSession(null);
  }, []);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      const stored = readStoredSession();
      if (!stored) {
        if (active) {
          setSession(null);
          setLoading(false);
        }
        return;
      }

      try {
        const response = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${stored.accessToken}` },
        });
        if (!response.ok) {
          if (active) clearSession();
        } else {
          const user: User = await response.json();
          const restored = { ...stored, user };
          sessionStorage.setItem(authStorageKey, JSON.stringify(restored));
          if (active) setSession(restored);
        }
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setLoading(false);
      }
    };

    restoreSession();
    return () => {
      active = false;
    };
  }, [clearSession]);

  useEffect(() => {
    if (!session) return;
    const timeout = window.setTimeout(
      clearSession,
      Math.max(session.expiresAt - Date.now(), 0),
    );
    return () => window.clearTimeout(timeout);
  }, [session, clearSession]);

  const signIn = useCallback((response: AuthResponse) => {
    const nextSession: AuthSession = {
      accessToken: response.accessToken,
      expiresAt: Date.now() + response.expiresIn * 1000,
      user: response.user,
    };
    sessionStorage.setItem(authStorageKey, JSON.stringify(nextSession));
    setSession(nextSession);
  }, []);

  const signOut = useCallback(async () => {
    let logoutError: Error | null = null;
    if (session?.accessToken) {
      try {
        const response = await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.accessToken}` },
        });
        if (!response.ok) {
          logoutError = new Error('The server could not invalidate this session.');
        }
      } catch {
        logoutError = new Error('Could not contact the server to invalidate this session.');
      }
    }
    clearSession();
    if (logoutError) throw logoutError;
  }, [session, clearSession]);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      accessToken: session?.accessToken ?? null,
      loading,
      signIn,
      signOut,
    }),
    [session, loading, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
