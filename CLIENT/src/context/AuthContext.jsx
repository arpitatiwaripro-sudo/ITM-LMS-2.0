import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext({ user: null });
export const useAuth = () => useContext(AuthContext);

// Where each kind of sign-in lands
export function homeFor(u) {
  if (!u) return '/login';
  if (u.role === 'admin') return '/admin';
  if (u.mode === 'designation') return u.designations?.length === 1 ? `/panel/${u.designations[0].role}` : '/panel';
  return u.role === 'faculty' ? '/faculty' : '/dashboard';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!localStorage.getItem('itm_token'));

  const logout = useCallback(() => { localStorage.removeItem('itm_token'); setUser(null); }, []);
  useEffect(() => {
    if (!localStorage.getItem('itm_token')) return;
    api.get('/auth/me').then((r) => setUser(r.data.user)).catch(logout).finally(() => setReady(true));
  }, [logout]);
  useEffect(() => { window.addEventListener('auth:expired', logout); return () => window.removeEventListener('auth:expired', logout); }, [logout]);

  const login = async (identifier, password) => {
    const r = await api.post('/auth/login', { identifier, password });
    localStorage.setItem('itm_token', r.data.token);
    setUser(r.data.user);
    return r.data.user;
  };
  return <AuthContext.Provider value={{ user, ready, login, logout }}>{children}</AuthContext.Provider>;
}
