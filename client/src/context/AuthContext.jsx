import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authService } from '../services';
import { TOKEN_KEY, setUnauthorizedHandler } from '../services/api';
import { getErrorMessage } from '../utils/errors';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));
  const [restoreError, setRestoreError] = useState('');

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    setRestoreError('');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, [logout]);

  const restoreSession = useCallback(async () => {
    if (!localStorage.getItem(TOKEN_KEY)) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setRestoreError('');
    try {
      const res = await authService.me();
      setUser(res.data.user);
    } catch (err) {
      if (err?.response?.status === 401) {
        logout();
      } else {
        setRestoreError(getErrorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  const startSession = useCallback((res) => {
    localStorage.setItem(TOKEN_KEY, res.data.token);
    setUser(res.data.user);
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
