import { createContext, useState, useEffect, useCallback } from 'react';
import { api } from '../utils/api';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('homeguard_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('homeguard_token'));
  const [home, setHome] = useState(() => {
    const saved = localStorage.getItem('homeguard_home');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    if (localStorage.getItem('homeguard_token')) {
      api.auth.logout().catch(() => {});
    }
    localStorage.removeItem('homeguard_token');
    localStorage.removeItem('homeguard_user');
    localStorage.removeItem('homeguard_home');
    setToken(null);
    setUser(null);
    setHome(null);
  }, []);

  const fetchSession = useCallback(async () => {
    const storedToken = localStorage.getItem('homeguard_token');
    if (!storedToken) {
      setLoading(false);
      return;
    }

    try {
      const res = await api.auth.getMe();
      if (res.success) {
        setUser(res.user);
        setHome(res.home);
        localStorage.setItem('homeguard_user', JSON.stringify(res.user));
        localStorage.setItem('homeguard_home', JSON.stringify(res.home));
      }
    } catch (err) {
      console.warn('Session restoration failed:', err.message);
      logout();
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    fetchSession();

    const handleAuthChange = () => {
      setUser(null);
      setToken(null);
      setHome(null);
    };

    window.addEventListener('homeguard_auth_change', handleAuthChange);
    return () => window.removeEventListener('homeguard_auth_change', handleAuthChange);
  }, [fetchSession]);

  const login = async (email, password) => {
    const res = await api.auth.login({ email, password });
    if (res.success) {
      setToken(res.token);
      setUser(res.user);
      setHome(res.home);
      localStorage.setItem('homeguard_token', res.token);
      localStorage.setItem('homeguard_user', JSON.stringify(res.user));
      localStorage.setItem('homeguard_home', JSON.stringify(res.home));
      return res;
    }
  };

  const signup = async (formData) => {
    const res = await api.auth.signup(formData);
    if (res.success) {
      setToken(res.token);
      setUser(res.user);
      setHome(res.home);
      localStorage.setItem('homeguard_token', res.token);
      localStorage.setItem('homeguard_user', JSON.stringify(res.user));
      localStorage.setItem('homeguard_home', JSON.stringify(res.home));
      return res;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        home,
        token,
        loading,
        isAuthenticated: !!token && !!user,
        login,
        signup,
        logout,
        refreshUser: fetchSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
