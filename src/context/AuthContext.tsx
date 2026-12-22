import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { ApiError } from '../services/api';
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

  const refreshSession = useCallback(async () => {
    setIsLoading(true);
    try {
      const me = await authApi.me();
      setUser(me);
      setBackendMode('connected');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        // Backend is alive, user simply has no valid session cookie
        setUser(null);
        setBackendMode('connected');
      } else {
        // Backend not reachable
        setUser(null);
        setBackendMode('offline');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = useCallback(async (payload: LoginPayload) => {
    try {
      const loggedIn = await authApi.login(payload);
      setUser(loggedIn);
      setBackendMode('connected');
      return { ok: true };
    } catch (err) {
      if (err instanceof ApiError && err.isNetworkError) {
        setBackendMode('offline');
        return {
          ok: false,
          error: 'Unable to reach the authentication server. Please verify the backend is running.',
        };
      }
      return {
        ok: false,
        error: err instanceof ApiError ? err.message : 'Unable to sign in. Please check your credentials.',
      };
    }
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    try {
      const created = await authApi.register(payload);
      setUser(created);
      setBackendMode('connected');
      return { ok: true };
    } catch (err) {
      if (err instanceof ApiError && err.isNetworkError) {
        setBackendMode('offline');
        return {
          ok: false,
          error: 'Unable to reach the authentication server. Please verify the backend is running.',
        };
      }
      return {
        ok: false,
        error: err instanceof ApiError ? err.message : 'Could not create your account right now.',
      };
    }
  }, []);

  const logout = useCallback(async () => {
    if (backendMode === 'connected') {
      try {
        await authApi.logout();
      } catch {
        // Clear local state regardless
      }
    }
    setUser(null);
  }, [backendMode]);

  const logoutAll = useCallback(async () => {
    if (backendMode === 'connected') {
      try {
        await authApi.logoutAll();
      } catch {
        // Clear local state regardless
      }
    }
    setUser(null);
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
