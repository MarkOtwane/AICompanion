import { queryClient } from "./queryClient";

const BASE = "";

export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(BASE + path, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  if (res.status === 401) {
    throw new Error("UNAUTHORIZED");
  }
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const j = await res.json();
      msg = j.message || j.error || msg;
    } catch {}
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const authApi = {
  me: () => api("/api/auth/me"),
  login: (username: string, password: string) =>
    api("/api/auth/login", { method: "POST", body: JSON.stringify({ username, password }) }),
  register: (username: string, email: string, password: string) =>
    api("/api/auth/register", { method: "POST", body: JSON.stringify({ username, email, password }) }),
  logout: () => api("/api/auth/logout", { method: "POST" }),
  resetRequest: (email: string) =>
    api("/api/auth/password-reset/request", { method: "POST", body: JSON.stringify({ email }) }),
  resetConfirm: (token: string, password: string) =>
    api("/api/auth/password-reset/confirm", { method: "POST", body: JSON.stringify({ token, password }) }),
};
