import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ApiError, normalizeErrorMessage } from '../services/api';
import { authApi, type LoginPayload, type ProfilePatchPayload, type RegisterPayload } from '../services/authApi';
import type { User } from '../types';

export type BackendMode = 'checking' | 'connected' | 'offline';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isDemoSession: boolean;
  backendMode: BackendMode;
  login: (payload: LoginPayload) => Promise<{ ok: boolean; error?: string }>;
  register: (payload: RegisterPayload) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  updateProfile: (patch: ProfilePatchPayload) => Promise<{ ok: boolean; error?: string }>;
  refreshSession: () => Promise<void>;
  deleteAccountDemo: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Cookie-based session auth context wired to `/api/auth/me`.
 * No auth tokens or passwords are ever stored in localStorage.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [backendMode, setBackendMode] = useState<BackendMode>('checking');
  const authRevision = useRef(0);
  const sessionRequest = useRef<Promise<void> | null>(null);

  const refreshSession = useCallback(async () => {
    if (sessionRequest.current) return sessionRequest.current;
    const requestRevision = authRevision.current;
    setIsLoading(true);
    const request = (async () => {
      try {
        const me = await authApi.me();
        if (authRevision.current === requestRevision) {
          setUser(me);
          setBackendMode('connected');
        }
      } catch (err) {
        if (authRevision.current === requestRevision) {
          if (err instanceof ApiError && err.status === 401) {
            // Backend is alive, user simply has no valid session cookie
            setUser(null);
            setBackendMode('connected');
          } else {
            setUser(null);
            setBackendMode(err instanceof ApiError && err.isNetworkError ? 'offline' : 'connected');
          }
        }
      } finally {
        if (authRevision.current === requestRevision) setIsLoading(false);
        sessionRequest.current = null;
      }
    })();
    sessionRequest.current = request;
    return request;
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = useCallback(async (payload: LoginPayload) => {
    const operationRevision = ++authRevision.current;
    try {
      const loggedIn = await authApi.login(payload);
      if (authRevision.current === operationRevision) {
        setUser(loggedIn);
        setBackendMode('connected');
        setIsLoading(false);
      }
      return { ok: true };
    } catch (err) {
      if (authRevision.current === operationRevision) setIsLoading(false);
      if (err instanceof ApiError && err.isNetworkError) {
        if (authRevision.current === operationRevision) setBackendMode('offline');
        return {
          ok: false,
          error: 'Could not connect to the authentication service. Check your connection and try again.',
        };
      }
      if (err instanceof ApiError && err.isTimeoutError) {
        if (authRevision.current === operationRevision) setBackendMode('connected');
        return { ok: false, error: 'The authentication service took too long to respond. Please try again.' };
      }
      if (authRevision.current === operationRevision && err instanceof ApiError && err.status > 0) setBackendMode('connected');
      return {
        ok: false,
        error: err instanceof ApiError ? err.message : 'Unable to sign in. Please check your credentials.',
      };
    }
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const operationRevision = ++authRevision.current;
    try {
      const created = await authApi.register(payload);
      if (authRevision.current === operationRevision) {
        setUser(created);
        setBackendMode('connected');
        setIsLoading(false);
      }
      return { ok: true };
    } catch (err) {
      if (authRevision.current === operationRevision) setIsLoading(false);
      if (err instanceof ApiError && err.isNetworkError) {
        if (authRevision.current === operationRevision) setBackendMode('offline');
        return {
          ok: false,
          error: 'Could not connect to the authentication service. Check your connection and try again.',
        };
      }
      if (err instanceof ApiError && err.isTimeoutError) {
        if (authRevision.current === operationRevision) setBackendMode('connected');
        return { ok: false, error: 'The authentication service took too long to respond. Please try again.' };
      }
      if (authRevision.current === operationRevision && err instanceof ApiError && err.status > 0) setBackendMode('connected');
      return {
        ok: false,
        error: normalizeErrorMessage(err, 'Could not create your account right now.'),
      };
    }
  }, []);

  const logout = useCallback(async () => {
    const operationRevision = ++authRevision.current;
    if (backendMode === 'connected') {
      try {
        await authApi.logout();
      } catch {
        // Clear local state regardless
      }
    }
    if (authRevision.current === operationRevision) {
      setUser(null);
      setIsLoading(false);
    }
  }, [backendMode]);

  const logoutAll = useCallback(async () => {
    const operationRevision = ++authRevision.current;
    if (backendMode === 'connected') {
      try {
        await authApi.logoutAll();
      } catch {
        // Clear local state regardless
      }
    }
    if (authRevision.current === operationRevision) {
      setUser(null);
      setIsLoading(false);
    }
  }, [backendMode]);

  const updateProfile = useCallback(
    async (patch: ProfilePatchPayload) => {
      if (backendMode !== 'connected') {
        return { ok: false, error: 'Backend is unavailable. Please try again shortly.' };
      }
      try {
        const updated = await authApi.updateProfile(patch);
        setUser(updated);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof ApiError ? err.message : 'Unable to save profile changes.',
        };
      }
    },
    [backendMode],
  );

  const deleteAccountDemo = useCallback(async () => {
    await authApi.deleteAccount();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isDemoSession: false,
        backendMode,
        login,
        register,
        logout,
        logoutAll,
        updateProfile,
        refreshSession,
        deleteAccountDemo,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
