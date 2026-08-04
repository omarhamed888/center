import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import * as authApi from '../api/auth';
import { ApiError, getStoredToken, setStoredToken } from '../api/client';
import type { LoginResponse, MeResponse, PrincipalType } from '../api/types';

type AuthState = {
  token: string | null;
  principal: { type: PrincipalType; id: string } | null;
  loading: boolean;
  login: (identifier: string, password: string, remember: boolean) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [principal, setPrincipal] = useState<{ type: PrincipalType; id: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const stored = getStoredToken();
    if (!stored) {
      setToken(null);
      setPrincipal(null);
      setLoading(false);
      return;
    }
    try {
      const me: MeResponse = await authApi.me();
      setToken(stored);
      setPrincipal(me.principal);
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        setStoredToken(null);
        setToken(null);
        setPrincipal(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(async (identifier: string, password: string, remember: boolean) => {
    const result: LoginResponse = await authApi.login({ identifier, password, remember });
    setStoredToken(result.token);
    setToken(result.token);
    setPrincipal(result.principal);
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setToken(null);
    setPrincipal(null);
  }, []);

  const value = useMemo(
    () => ({ token, principal, loading, login, logout, refresh }),
    [token, principal, loading, login, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
