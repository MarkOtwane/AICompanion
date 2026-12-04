import { createContext, useContext, useState, useEffect, useCallback } from "react";
import * as SecureStore from "expo-secure-store";
import {
  login as apiLogin,
  logout as apiLogout,
  me as apiMe,
  register as apiRegister,
  clearSessionCookie,
  getSessionCookie,
} from "@/api/client";
import type { User } from "@/types";

type AuthContextType = {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, email: string | undefined, password: string) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const checkAuth = useCallback(async () => {
    try {
      const cookie = await getSessionCookie();
      if (!cookie) {
        setUser(null);
        return;
      }
      const data = await apiMe();
      setUser(data.user);
    } catch {
      setUser(null);
      await clearSessionCookie();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = async (username: string, password: string) => {
    const data = await apiLogin({ username, password });
    setUser(data.user);
  };

  const register = async (
    username: string,
    email: string | undefined,
    password: string
  ) => {
    const data = await apiRegister({ username, email, password });
    setUser(data.user);
  };

  const logout = async () => {
    try {
      await apiLogout();
    } catch {
      // ignore logout errors; clear local state anyway
    }
    await clearSessionCookie();
    setUser(null);
  };

  const value = {
    user,
    loading,
    isAuthenticated: !!user,
    login,
    register,
    logout,
    checkAuth,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
