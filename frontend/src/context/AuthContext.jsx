import { createContext, useContext, useState, useEffect } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = authAPI.getToken();
    const stored = localStorage.getItem('civic_user');
    if (token && stored) {
      try {
        setUser(JSON.parse(stored));
      } catch {}
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    const data = await authAPI.login(email, password);
    authAPI.setTokens(data.access_token, data.refresh_token);
    const userData = { ...data.user, avatar: data.user.name[0].toUpperCase() };
    localStorage.setItem('civic_user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const register = async (payload) => {
    const data = await authAPI.register(payload);
    authAPI.setTokens(data.access_token, data.refresh_token);
    const userData = { ...data.user, avatar: data.user.name[0].toUpperCase() };
    localStorage.setItem('civic_user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const logout = () => {
    authAPI.clearTokens();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
