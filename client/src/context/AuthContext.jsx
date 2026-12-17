import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authApi from '../api/auth';
import { TOKEN_KEY, setUnauthorizedHandler } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  // On first load, restore the session from a saved token.
  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!localStorage.getItem(TOKEN_KEY)) return;
    authApi.getMe()
      .then(setUser)
      .catch(logout)
      .finally(() => setLoading(false));
  }, [logout]);

  const handleAuth = useCallback(({ user: u, token }) => {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(u);
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    login: (data) => authApi.login(data).then(handleAuth),
    register: (data) => authApi.register(data).then(handleAuth),
    logout,
  }), [user, loading, handleAuth, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// The provider and its hook live together on purpose.
// oxlint-disable-next-line react/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
