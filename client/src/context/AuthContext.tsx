import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/api/endpoints';
import { ApiError, onUnauthorized } from '@/api/client';
import { qk } from '@/api/keys';
import type { Role, SessionUser } from '@/lib/types';

interface AuthState {
  user: SessionUser | null;
  loading: boolean;
  /** Set when the session check failed for a reason other than 401 (server down). */
  error: unknown;
  retry: () => void;
  /** Set after login/register so the session is available immediately. */
  setUser: (u: SessionUser | null) => void;
  logout: () => Promise<void>;
  hasRole: (...roles: Role[]) => boolean;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { data, isPending, error, refetch } = useQuery({
    queryKey: qk.me,
    queryFn: async () => {
      try {
        return await authApi.me();
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    staleTime: 5 * 60_000,
    retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
  });

  const setUser = useCallback((u: SessionUser | null) => qc.setQueryData(qk.me, u), [qc]);
  // Sign the UI out: keep the session query (now null) so its observers update, drop all other cached data.
  const endSession = useCallback(() => {
    qc.setQueryData(qk.me, null);
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== qk.me[0] });
  }, [qc]);

  useEffect(() => {
    // Any 401 on an authenticated call means the cookie expired: drop cached data and show login.
    onUnauthorized(() => {
      if (qc.getQueryData(qk.me)) endSession();
    });
  }, [qc, endSession]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      endSession();
    }
  }, [endSession]);

  const value = useMemo<AuthState>(
    () => ({
      user: data ?? null,
      loading: isPending,
      error,
      retry: () => void refetch(),
      setUser,
      logout,
      hasRole: (...roles) => !!data && roles.includes(data.role),
    }),
    [data, isPending, error, refetch, setUser, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

/** For pages that are only rendered behind RequireAuth. */
export function useUser(): SessionUser {
  const { user } = useAuth();
  if (!user) throw new Error('useUser used outside an authenticated route');
  return user;
}
