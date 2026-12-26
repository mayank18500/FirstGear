import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, setAccessToken, setOnUnauthorized } from '../services/api';

const AuthContext = createContext(null);
const SESSION_HINT_KEY = 'fg_has_session';

// Shared in-flight promise prevents React 18 StrictMode double-mount from firing
// two competing /auth/refresh calls with the same rotating refresh cookie.
let initialRefreshPromise = null;

const setSessionHint = (active) => {
  try {
    if (active) {
      localStorage.setItem(SESSION_HINT_KEY, '1');
    } else {
      localStorage.removeItem(SESSION_HINT_KEY);
    }
  } catch {
    // Ignore storage quota/privacy mode errors
  }
};

const hasSessionHint = () => {
  try {
    return localStorage.getItem(SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(() => hasSessionHint());

  const clearAuth = useCallback(() => {
    setAccessToken(null);
    setSessionHint(false);
    setUser(null);
  }, []);

  useEffect(() => {
    setOnUnauthorized(clearAuth);
    return () => setOnUnauthorized(null);
  }, [clearAuth]);

  // Only attempt silent refresh when a prior session hint exists (eliminates noisy 401s on cold visits)
  useEffect(() => {
    if (!hasSessionHint()) {
      setAuthLoading(false);
      return undefined;
    }

    let active = true;

    const restoreSession = async () => {
      try {
        if (!initialRefreshPromise) {
          initialRefreshPromise = authApi.refresh().finally(() => {
            initialRefreshPromise = null;
          });
        }
        const data = await initialRefreshPromise;
        if (!active) return;
        setAccessToken(data.accessToken);
        setSessionHint(true);
        setUser(data.user);
      } catch (err) {
        if (!active) return;
        // Only clear session hint on explicit auth failure, not transient network/503 errors
        const status = err?.response?.status;
        if (status === 401 || status === 403) {
          clearAuth();
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    };

    restoreSession();
    return () => {
      active = false;
    };
  }, [clearAuth]);

  const login = useCallback(async (credentials) => {
    const data = await authApi.login(credentials);
    setAccessToken(data.accessToken);
    setSessionHint(true);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await authApi.register(payload);
    setAccessToken(data.accessToken);
    setSessionHint(true);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearAuth();
    }
  }, [clearAuth]);

  const logoutAll = useCallback(async () => {
    try {
      await authApi.logoutAll();
    } finally {
      clearAuth();
    }
  }, [clearAuth]);

  const value = useMemo(
    () => ({
      user,
      role: user?.role || null,
      isAuthenticated: Boolean(user),
      authLoading,
      login,
      register,
      logout,
      logoutAll,
    }),
    [user, authLoading, login, register, logout, logoutAll]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
