import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';

const AUTH_KEY = '@triptracker/auth';

interface AuthState {
  userId: number | null;
  username: string | null;
}

interface AuthContextValue extends AuthState {
  isLoading: boolean;
  login: (userId: number, username: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [auth, setAuth] = useState<AuthState>({ userId: null, username: null });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(AUTH_KEY).then((raw) => {
      if (raw) {
        try {
          const parsed: AuthState = JSON.parse(raw);
          if (parsed.userId && parsed.username) setAuth(parsed);
        } catch {
          // ignore corrupted storage
        }
      }
      setIsLoading(false);
    });
  }, []);

  const login = async (userId: number, username: string) => {
    const next: AuthState = { userId, username };
    setAuth(next);
    await AsyncStorage.setItem(AUTH_KEY, JSON.stringify(next));
  };

  const logout = async () => {
    setAuth({ userId: null, username: null });
    await AsyncStorage.removeItem(AUTH_KEY);
  };

  return (
    <AuthContext.Provider value={{ ...auth, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
