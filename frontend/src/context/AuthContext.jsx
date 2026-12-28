import { createContext, useState, useEffect, useCallback, useContext } from 'react';
import {
  getStoredSession,
  setStoredSession,
  clearStoredSession,
  registerUnauthorizedHandler,
} from '../api/client';
import { authApi } from '../api/services';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    clearStoredSession();
    setUser(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      clearStoredSession();
      setUser(null);
    });
    return () => registerUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      const session = getStoredSession();
      if (!session?.token) {
        if (active) setLoading(false);
        return;
      }

      try {
        const res = await authApi.getMe();
        if (active && res?.data) {
          const fresh = { ...res.data, token: session.token };
          setStoredSession(fresh);
          setUser(fresh);
        }
      } catch {
        clearStoredSession();
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    hydrate();
    return () => {
      active = false;
    };
  }, []);

  const persistAuthPayload = useCallback((payload) => {
    const sessionUser = {
      ...payload.user,
      token: payload.token,
    };
    setStoredSession(sessionUser);
    setUser(sessionUser);
    return sessionUser;
  }, []);

  const login = useCallback(
    async (email, password) => {
      const res = await authApi.login({ email, password });
      return persistAuthPayload(res.data);
    },
    [persistAuthPayload]
  );

  const register = useCallback(
    async (payload) => {
      const res = await authApi.register(payload);
      return persistAuthPayload(res.data);
    },
    [persistAuthPayload]
  );

  const updateUser = useCallback((updatedProfile, newToken) => {
    setUser((prev) => {
      const token = newToken || prev?.token || getStoredSession()?.token;
      const merged = { ...prev, ...updatedProfile, token };
      setStoredSession(merged);
      return merged;
    });
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
