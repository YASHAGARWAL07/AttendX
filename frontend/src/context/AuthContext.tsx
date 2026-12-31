import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '../services/api';
import type { User } from '../types';

interface RegisterInput {
  name: string;
  enrollment: string;
  department: string;
  semesterName?: string;
  otp: string;
  password: string;
}

interface Auth {
  user: User | null;
  loading: boolean;
  setUser: (user: User) => void;
  login: (identifier: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<Auth>(null!);
export const useAuth = () => useContext(AuthContext);

const clearLocalPrefs = () => {
  try {
    localStorage.removeItem('attendx_onboarding_prefs');
    localStorage.removeItem('attendx_academic_events');
    localStorage.removeItem('attendx_remaining_estimates');
  } catch {
    // ignore storage errors
  }
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<{ user: User | null }>('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));

    const expire = () => {
      clearLocalPrefs();
      setUser(null);
    };
    window.addEventListener('session-expired', expire);
    return () => window.removeEventListener('session-expired', expire);
  }, []);

  const signIn = async (path: string, body: object) => {
    setUser((await api.post<{ user: User }>(path, body)).user);
  };

  const value: Auth = {
    user,
    loading,
    setUser,
    login: (identifier, password) => signIn('/auth/login', { identifier, password }),
    register: (input) => signIn('/auth/register', input),
    logout: async () => {
      await api.post('/auth/logout');
      clearLocalPrefs();
      setUser(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
