import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { api } from '../services/api';
import { chatWs } from '../services/ws';

interface User {
  id: string;
  username: string;
  nickname: string;
  avatar: string;
  balance: number;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string, nickname?: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    try {
      const { user: u } = await api.getMe();
      setUser(u);
    } catch {
      setUser(null);
      api.logout();
    }
  };

  useEffect(() => {
    const token = api.getToken();
    if (token) {
      refreshUser().finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  // Connect WebSocket when user is logged in
  useEffect(() => {
    if (user) {
      chatWs.connect();
    } else {
      chatWs.disconnect();
    }
    return () => chatWs.disconnect();
  }, [user]);

  const login = async (username: string, password: string) => {
    const { user: u } = await api.login(username, password);
    setUser(u);
  };

  const register = async (username: string, password: string, nickname?: string) => {
    const { user: u } = await api.register(username, password, nickname);
    setUser(u);
  };

  const logout = () => {
    api.logout();
    chatWs.disconnect();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}