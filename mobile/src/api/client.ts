import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import * as SecureStore from "expo-secure-store";
import { API_BASE_URL } from "./types";

const SESSION_COOKIE_KEY = "mediabot_session_cookie";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
  timeout: 15000,
});

// Attach stored session cookie to every request
api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const cookie = await SecureStore.getItemAsync(SESSION_COOKIE_KEY);
  if (cookie) {
    config.headers.Cookie = cookie;
  }
  return config;
});

// Capture Set-Cookie from login/register responses and persist it
api.interceptors.response.use(
  (response) => {
    const setCookie = response.headers["set-cookie"];
    if (setCookie) {
      const cookieValue = Array.isArray(setCookie)
        ? setCookie.join("; ")
        : setCookie;
      SecureStore.setItemAsync(SESSION_COOKIE_KEY, cookieValue).catch(() => {});
    }
    return response;
  },
  (error: AxiosError) => {
    // Persist cookie even on error responses (e.g. 401 may still set cookie)
    if (error.response?.headers["set-cookie"]) {
      const setCookie = error.response.headers["set-cookie"];
      const cookieValue = Array.isArray(setCookie)
        ? setCookie.join("; ")
        : setCookie;
      SecureStore.setItemAsync(SESSION_COOKIE_KEY, cookieValue).catch(() => {});
    }
    return Promise.reject(error);
  }
);

export function clearSessionCookie() {
  return SecureStore.deleteItemAsync(SESSION_COOKIE_KEY).catch(() => {});
}

export function getSessionCookie() {
  return SecureStore.getItemAsync(SESSION_COOKIE_KEY);
}

// --- Auth ---
export async function register(data: {
  username: string;
  email?: string;
  password: string;
}) {
  const res = await api.post("/api/auth/register", data);
  return res.data;
}

export async function login(data: { username: string; password: string }) {
  const res = await api.post("/api/auth/login", data);
  return res.data;
}

export async function logout() {
  const res = await api.post("/api/auth/logout");
  await clearSessionCookie();
  return res.data;
}

export async function me() {
  const res = await api.get("/api/auth/me");
  return res.data;
}

export async function passwordResetRequest(username: string) {
  const res = await api.post("/api/auth/password-reset/request", { username });
  return res.data;
}

export async function passwordResetConfirm(token: string, password: string) {
  const res = await api.post("/api/auth/password-reset/confirm", {
    token,
    password,
  });
  return res.data;
}

// --- Applications ---
export async function getApplications() {
  const res = await api.get("/api/applications");
  return res.data;
}

export async function getUserApplications() {
  const res = await api.get("/api/user/applications");
  return res.data;
}

export async function upsertUserApplication(data: {
  appId: number;
  dailyLimitMinutes?: number;
  allowedStart?: string | null;
  allowedEnd?: string | null;
  isRestricted?: boolean;
}) {
  const res = await api.post("/api/user/applications", data);
  return res.data;
}

export async function deleteUserApplication(appId: number) {
  const res = await api.delete(`/api/user/applications/${appId}`);
  return res.data;
}

// --- Usage ---
export async function recordUsage(data: {
  appId: number;
  date?: string;
  minutes: number;
}) {
  const res = await api.post("/api/usage", data);
  return res.data;
}

export async function getUsageToday() {
  const res = await api.get("/api/usage/today");
  return res.data;
}

export async function getUsageRange(start: string, end: string) {
  const res = await api.get("/api/usage/range", { params: { start, end } });
  return res.data;
}

export async function getDashboardSummary(date?: string) {
  const res = await api.get("/api/dashboard/summary", {
    params: date ? { date } : undefined,
  });
  return res.data;
}

// --- Restriction ---
export async function getRestrictionStatus() {
  const res = await api.get("/api/restriction/status");
  return res.data;
}

export async function createEmergencyOverride(data: {
  reason: string;
  expiresAt: string;
}) {
  const res = await api.post("/api/restriction/override", data);
  return res.data;
}

export async function getEmergencyOverride() {
  const res = await api.get("/api/restriction/override");
  return res.data;
}

export async function revokeEmergencyOverride() {
  const res = await api.post("/api/restriction/override/revoke");
  return res.data;
}

// --- Pause ---
export async function upsertUserPause(data: {
  isPaused: boolean;
  expiresAt?: string;
  reason?: string;
}) {
  const res = await api.post("/api/pause", data);
  return res.data;
}

export async function getUserPause() {
  const res = await api.get("/api/pause");
  return res.data;
}

// --- Activities ---
export async function getActivities() {
  const res = await api.get("/api/activities");
  return res.data;
}

export async function createActivity(data: {
  name: string;
  description?: string;
  startTime?: string;
  durationMinutes: number;
  priority?: string;
  verificationMethod?: string;
  isActive?: boolean;
}) {
  const res = await api.post("/api/activities", data);
  return res.data;
}

export async function updateActivity(
  id: number,
  data: Partial<{
    name: string;
    description: string;
    startTime: string;
    durationMinutes: number;
    priority: string;
    verificationMethod: string;
    isCompleted: boolean;
    isActive: boolean;
  }>
) {
  const res = await api.put(`/api/activities/${id}`, data);
  return res.data;
}

export async function deleteActivity(id: number) {
  const res = await api.delete(`/api/activities/${id}`);
  return res.data;
}

// --- Activity sessions ---
export async function createActivitySession(activityId: number) {
  const res = await api.post(`/api/activities/${activityId}/sessions`);
  return res.data;
}

export async function endActivitySession(
  sessionId: number,
  elapsedMinutes: number
) {
  const res = await api.post(`/api/activities/sessions/${sessionId}/end`, {
    elapsedMinutes,
  });
  return res.data;
}

export async function verifyActivitySession(
  sessionId: number,
  method: string,
  evidence?: string
) {
  const res = await api.post(`/api/activities/sessions/${sessionId}/verify`, {
    method,
    evidence,
  });
  return res.data;
}

export async function getActivitySessions(start?: string, end?: string) {
  const res = await api.get("/api/activities/sessions", {
    params: { start, end },
  });
  return res.data;
}

// --- Gaming ---
export async function getGamingConfig() {
  const res = await api.get("/api/gaming/config");
  return res.data;
}

export async function upsertGamingConfig(data: {
  dailyLimitMinutes?: number;
  weeklyLimitMinutes?: number;
  sessionLimitMinutes?: number;
  mandatoryBreakMinutes?: number;
  isEnabled?: boolean;
}) {
  const res = await api.post("/api/gaming/config", data);
  return res.data;
}

export async function createGamingSession(data: { appId?: number }) {
  const res = await api.post("/api/gaming/sessions", data);
  return res.data;
}

export async function endGamingSession(
  sessionId: number,
  minutes: number,
  breakReminders?: number
) {
  const res = await api.post(`/api/gaming/sessions/${sessionId}/end`, {
    minutes,
    breakReminders,
  });
  return res.data;
}

export async function getGamingSessions(start?: string, end?: string) {
  const res = await api.get("/api/gaming/sessions", {
    params: { start, end },
  });
  return res.data;
}

// --- AI Coach ---
export async function analyzeUsage() {
  const res = await api.post("/api/ai/coach/analyze");
  return res.data;
}

export async function coachReport(period: "daily" | "weekly" = "daily") {
  const res = await api.get("/api/ai/coach/report", { params: { period } });
  return res.data;
}

// --- Notifications ---
export async function getNotifications(unread?: boolean) {
  const res = await api.get("/api/notifications", {
    params: unread !== undefined ? { unread } : undefined,
  });
  return res.data;
}

export async function createNotification(data: {
  type: string;
  title: string;
  body: string;
  scheduledFor: string;
}) {
  const res = await api.post("/api/notifications", data);
  return res.data;
}

export async function markNotificationRead(id: number) {
  const res = await api.put(`/api/notifications/${id}/read`);
  return res.data;
}

export async function getUnsentNotifications() {
  const res = await api.get("/api/notifications/unsent");
  return res.data;
}

export async function markNotificationSent(id: number) {
  const res = await api.put(`/api/notifications/${id}/sent`);
  return res.data;
}

// --- Export ---
export async function exportData() {
  const res = await api.get("/api/export");
  return res.data;
}

// --- Account ---
export async function deleteAccount() {
  const res = await api.delete("/api/account");
  await clearSessionCookie();
  return res.data;
}

export default api;
