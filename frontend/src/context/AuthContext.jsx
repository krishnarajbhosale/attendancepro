import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api, {
  setAccessToken,
  registerAuthFailureHandler,
  doRefresh,
} from '../api/axios.js';

const AuthContext = createContext(null);

// Decode a JWT payload (no verification — only to read user info for the UI).
const decodeToken = (token) => {
  try {
    const payload = token.split('.')[1];
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const data = JSON.parse(json);
    return {
      id: data.userId,
      name: data.name,
      role: data.role,
      tenantId: data.tenantId,
    };
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  const applyToken = useCallback((token, userObj) => {
    setAccessToken(token);
    setToken(token);
    setUser(userObj || decodeToken(token));
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore — logout should always succeed locally
    }
    setAccessToken(null);
    setToken(null);
    setUser(null);
  }, []);

  // Register a handler so the axios interceptor can force-logout on refresh failure.
  useEffect(() => {
    registerAuthFailureHandler(() => {
      setAccessToken(null);
      setToken(null);
      setUser(null);
    });
  }, []);

  // On app load, try to silently restore the session via the refresh cookie.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const token = await doRefresh();
        if (active && token) applyToken(token);
      } catch {
        // No valid cookie — user stays logged out.
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [applyToken]);

  const login = useCallback(async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { accessToken: token, user: userObj } = res.data;
    applyToken(token, userObj);
    return userObj;
  }, [applyToken]);

  const value = {
    user,
    accessToken,
    loading,
    isAuthenticated: !!user,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
