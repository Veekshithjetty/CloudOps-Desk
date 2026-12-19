import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { authService } from '../services';
import { advanceAuthGeneration, TOKEN_KEY, setUnauthorizedHandler } from '../services/api';
import { getErrorMessage } from '../utils/errors';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));
  const [restoreError, setRestoreError] = useState('');
  const authOperation = useRef(0);

  const logout = useCallback(() => {
    authOperation.current += 1;
    advanceAuthGeneration();
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    setLoading(false);
    setRestoreError('');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, [logout]);

  const restoreSession = useCallback(async () => {
    const operation = ++authOperation.current;
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setRestoreError('');
    try {
      const res = await authService.me();
      if (operation !== authOperation.current || localStorage.getItem(TOKEN_KEY) !== token) return;
      setUser(res.data.user);
    } catch (err) {
      if (operation !== authOperation.current || localStorage.getItem(TOKEN_KEY) !== token) return;
      if (err?.response?.status === 401) {
        logout();
      } else {
        setRestoreError(getErrorMessage(err));
      }
    } finally {
      if (operation === authOperation.current) setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  const startSession = useCallback((res) => {
    authOperation.current += 1;
    advanceAuthGeneration();
    localStorage.setItem(TOKEN_KEY, res.data.token);
    setUser(res.data.user);
    setLoading(false);
    setRestoreError('');
    return res.data.user;
  }, []);

  const login = useCallback((creds) => authService.login(creds).then(startSession), [startSession]);
  const register = useCallback((body) => authService.register(body).then(startSession), [startSession]);

  const value = useMemo(
    () => ({
      user,
      setUser,
      loading,
      restoreError,
      retryRestore: restoreSession,
      login,
      register,
      logout,
      isAdmin: user?.role === 'admin',
    }),
    [user, loading, restoreError, restoreSession, login, register, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
