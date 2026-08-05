import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { checkCells } from '../api/authorization';
import * as authApi from '../api/auth';
import { ApiError, getStoredToken, setStoredToken } from '../api/client';
import type { LoginResponse, MeResponse, PrincipalType } from '../api/types';
import { cellPermissionKey, uniqueNavViewCells } from '../modules/catalog';

type AuthState = {
  token: string | null;
  principal: { type: PrincipalType; id: string } | null;
  loading: boolean;
  /** Permission keys (`resource:view`) allowed for the current principal. Null while loading. */
  allowedCells: Set<string> | null;
  canView: (resourceKey: string) => boolean;
  login: (
    identifier: string,
    password: string,
    remember: boolean,
  ) => Promise<{ type: PrincipalType; id: string }>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

async function loadAllowedCells(): Promise<Set<string>> {
  const cells = uniqueNavViewCells();
  if (!cells.length) return new Set();
  try {
    const { results } = await checkCells(cells);
    return new Set(
      results.filter((r) => r.allowed).map((r) => cellPermissionKey(r.resourceKey, r.actionKey)),
    );
  } catch {
    // Fail closed for nav: hide gated items until authz recovers.
    return new Set();
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [principal, setPrincipal] = useState<{ type: PrincipalType; id: string } | null>(null);
  const [allowedCells, setAllowedCells] = useState<Set<string> | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const stored = getStoredToken();
    if (!stored) {
      setToken(null);
      setPrincipal(null);
      setAllowedCells(null);
      setLoading(false);
      return;
    }
    try {
      const me: MeResponse = await authApi.me();
      setToken(stored);
      setPrincipal(me.principal);
      setAllowedCells(await loadAllowedCells());
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        setStoredToken(null);
        setToken(null);
        setPrincipal(null);
        setAllowedCells(null);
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
    setAllowedCells(await loadAllowedCells());
    return result.principal;
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setToken(null);
    setPrincipal(null);
    setAllowedCells(null);
  }, []);

  const canView = useCallback(
    (resourceKey: string) => {
      if (!allowedCells) return false;
      return allowedCells.has(cellPermissionKey(resourceKey));
    },
    [allowedCells],
  );

  const value = useMemo(
    () => ({ token, principal, loading, allowedCells, canView, login, logout, refresh }),
    [token, principal, loading, allowedCells, canView, login, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
