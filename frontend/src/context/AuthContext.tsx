import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { authApi, getStoredToken, setStoredToken } from '@/api/client';
import type { User, UserStats } from '@/types';

interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
  password_confirmation: string;
  phone?: string;
}

interface AuthContextValue {
  user: User | null;
  stats: UserStats | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  updateUser: (nextUser: User) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<User | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(getStoredToken()));

  const clearSession = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    setStats(null);
  }, []);

  const refreshMe = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      clearSession();
      setLoading(false);
      return;
    }

    try {
      const res = await authApi.me();
      setUser(res.user);
      setStats(res.stats);
      setToken(activeToken);
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
    };
    window.addEventListener('ccop:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('ccop:unauthorized', handleUnauthorized);
  }, [clearSession]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login(email, password);
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
    if (res.stats) {
      setStats(res.stats);
    } else {
      // Populate live stats without blocking login return
      authApi
        .me()
        .then((me) => {
          setUser(me.user);
          setStats(me.stats);
        })
        .catch(() => undefined);
    }
    return res.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const res = await authApi.register(payload);
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
    setStats(
      res.stats ?? {
        bookmarks_count: 0,
        applications_count: 0,
        unread_notifications_count: 0,
      }
    );
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local session even if token already expired server-side
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const updateUser = useCallback((nextUser: User) => {
    setUser(nextUser);
  }, []);

  const isAdmin = Boolean(
    user?.role?.name && user.role.name.toLowerCase() === 'admin'
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      stats,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      isAdmin,
      login,
      register,
      logout,
      refreshMe,
      updateUser,
    }),
    [user, stats, token, loading, isAdmin, login, register, logout, refreshMe, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
