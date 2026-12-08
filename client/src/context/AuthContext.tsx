import { createContext, useContext, useEffect, useState } from "react";
import { authApi } from "@/lib/api";

interface User { id: number; username: string; email?: string; role?: string; }
interface Ctx { user: User | null; loading: boolean; login: (u: string, p: string) => Promise<void>; register: (u: string, e: string, p: string) => Promise<void>; logout: () => Promise<void>; refresh: () => Promise<void>; }
const AuthContext = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = async () => {
    try { const u = await authApi.me(); setUser(u); } catch { setUser(null); }
    finally { setLoading(false); }
  };
  useEffect(() => { refresh(); }, []);
  const login = async (u: string, p: string) => { await authApi.login(u, p); await refresh(); };
  const register = async (u: string, e: string, p: string) => { await authApi.register(u, e, p); await login(u, p); };
  const logout = async () => { await authApi.logout(); setUser(null); };
  return <AuthContext.Provider value={{ user, loading, login, register, logout, refresh }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const c = useContext(AuthContext);
  if (!c) throw new Error("useAuth outside provider");
  return c;
};
