import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { TOKEN_KEY } from '../services/api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setReady(true);
      return;
    }
    api
      .get('/auth/me')
      .then((r) => setUser(r.data.user))
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setReady(true));
  }, []);

  const setSession = useCallback((token, u) => {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(u);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  const toggleWatch = useCallback(async (vehicleId) => {
    const r = await api.post(`/vehicles/${vehicleId}/watchlist`);
    setUser((u) => (u ? { ...u, watchlist: r.data.watchlist } : u));
    return r.data.watching;
  }, []);

  const value = useMemo(() => ({ user, ready, setSession, logout, toggleWatch }), [user, ready, setSession, logout, toggleWatch]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
