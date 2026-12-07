import { type IStorage } from "../../server/storage";
import { comparePassword } from "../../server/password";
import {
  type User,
  type InsertUser,
  type Application,
  type InsertApplication,
  type UserApplication,
  type InsertUserApplication,
  type UsageRecord,
  type InsertUsageRecord,
  type UserSetting,
  type InsertUserSettings,
  type Activity,
  type InsertActivity,
  type ActivitySession,
  type InsertActivitySession,
  type UserGamingConfig,
  type InsertUserGamingConfig,
  type GamingSession,
  type InsertGamingSession,
  type Notification,
  type InsertNotification,
  type EmergencyOverride,
  type InsertEmergencyOverride,
  type UserPause,
  type InsertUserPause,
  type AuditLog,
  type InsertAuditLog,
  type ChatSession,
  type InsertChatSession,
  type DBMessage,
  type InsertMessage,
  type Message,
} from "@shared/schema";

type Table<T> = T[];

/**
 * In-memory mock storage implementing enough of IStorage for route-level
 * integration tests without a real PostgreSQL database.
 */
export class MockStorage implements IStorage {
  private static instanceCounter = 0;
  public readonly instanceId: number;
  users: Table<User> = [];
  applications: Table<Application> = [];
  userApplications: Table<UserApplication> = [];
  usageRecords: Table<UsageRecord> = [];
  userSettings: Table<UserSetting> = [];
  activities: Table<Activity> = [];
  activitySessions: Table<ActivitySession> = [];
  userGamingConfigs: Table<UserGamingConfig> = [];
  gamingSessions: Table<GamingSession> = [];
  notifications: Table<Notification> = [];
  emergencyOverrides: Table<EmergencyOverride> = [];
  userPauses: Table<UserPause> = [];
  auditLogs: Table<AuditLog> = [];
  chatSessions: Table<ChatSession> = [];
  messages: Table<DBMessage> = [];

  private seq = <T>(arr: Table<T>) => (arr.length ? Math.max(...arr.map((x: any) => x.id)) + 1 : 1);

  constructor() {
    MockStorage.instanceCounter++;
    this.instanceId = MockStorage.instanceCounter;
    console.log(`[MockStorage] Created instance #${this.instanceId}`);
  }

  // ---- Users ----
  async getUser(id: number) {
    return this.users.find((u) => u.id === id);
  }
  async getUserByUsername(username: string) {
    return this.users.find((u) => u.username === username);
  }
  async getUserByEmail(email: string) {
    return this.users.find((u) => u.email === email);
  }
  async createUser(insertUser: InsertUser) {
    const user: User = {
      ...insertUser,
      id: this.seq(this.users),
      createdAt: new Date(),
      updatedAt: new Date(),
      role: insertUser.role ?? "user",
      isActive: true,
      emailVerified: false,
      passwordResetToken: null,
      passwordResetExpires: null,
    } as any;
    this.users.push(user);
    return user;
  }
  async updateUser(id: number, data: Partial<User>) {
    const idx = this.users.findIndex((u) => u.id === id);
    if (idx === -1) return undefined;
    this.users[idx] = { ...this.users[idx], ...data, updatedAt: new Date() };
    return this.users[idx];
  }
  async deleteUser(id: number) {
    this.users = this.users.filter((u) => u.id !== id);
    return true;
  }
  async verifyPassword(id: number, password: string) {
    const user = await this.getUser(id);
    if (!user) return false;
    return comparePassword(password, user.passwordHash);
  }
  async setResetToken(userId: number, token: string, expires: Date) {
    const u = await this.getUser(userId);
    if (u) {
      u.passwordResetToken = token;
      u.passwordResetExpires = expires;
    }
  }
  async getUserByResetToken(token: string) {
    return this.users.find(
      (u) => u.passwordResetToken === token && new Date(u.passwordResetExpires!) >= new Date()
    );
  }
  async clearResetToken(userId: number) {
    const u = await this.getUser(userId);
    if (u) {
      u.passwordResetToken = null;
      u.passwordResetExpires = null;
    }
  }

  // ---- Applications ----
  async getApplications() {
    return [...this.applications].sort((a, b) => a.name.localeCompare(b.name));
  }
  async getApplicationById(id: number) {
    return this.applications.find((a) => a.id === id);
  }
  async getApplicationByPackage(packageName: string) {
    return this.applications.find((a) => a.packageName === packageName);
  }
  async createApplication(app: InsertApplication) {
    const created: Application = { ...app, id: this.seq(this.applications), createdAt: new Date() };
    this.applications.push(created);
    return created;
  }
  async seedDefaultApplications() {
    if (this.applications.length > 0) return;
    const defaults: InsertApplication[] = [
      { name: "Instagram", packageName: "com.instagram.android", category: "social", isSystem: false },
      { name: "Games", packageName: null, category: "gaming", isSystem: true },
    ];
    for (const d of defaults) await this.createApplication(d);
  }

  // ---- User applications ----
  async getUserApplications(userId: number) {
    return this.userApplications.filter((ua) => ua.userId === userId);
  }
  async getUserApplication(userId: number, appId: number) {
    return this.userApplications.find((ua) => ua.userId === userId && ua.appId === appId);
  }
  async upsertUserApplication(userId: number, appId: number, data: Partial<InsertUserApplication>) {
    const existing = await this.getUserApplication(userId, appId);
    if (existing) {
      Object.assign(existing, data, { updatedAt: new Date() });
      return existing;
    }
    const created: UserApplication = {
      id: this.seq(this.userApplications),
      userId,
      appId,
      dailyLimitMinutes: data.dailyLimitMinutes ?? null,
      allowedStart: data.allowedStart ?? null,
      allowedEnd: data.allowedEnd ?? null,
      isRestricted: data.isRestricted ?? false,
      isActive: data.isActive ?? true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.userApplications.push(created);
    return created;
  }
  async deleteUserApplication(userId: number, appId: number) {
    this.userApplications = this.userApplications.filter((ua) => !(ua.userId === userId && ua.appId === appId));
    return true;
  }

  // ---- Usage ----
  async recordUsage(userId: number, appId: number, date: Date, minutes: number) {
    const ds = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
    const existing = this.usageRecords.find((r) => r.userId === userId && r.appId === appId && r.date === ds);
    if (existing) {
      existing.minutesUsed += minutes;
      existing.lastUpdated = new Date();
      return existing;
    }
    const created: UsageRecord = {
      id: this.seq(this.usageRecords),
      userId,
      appId,
      date: ds,
      minutesUsed: minutes,
      lastUpdated: new Date(),
    };
    this.usageRecords.push(created);
    return created;
  }
  async getUsageByUserAndDate(userId: number, date: Date) {
    const ds = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
    return this.usageRecords.filter((r) => r.userId === userId && r.date === ds);
  }
  async getUsageByUserAndRange(userId: number, start: Date, end: Date) {
    return this.usageRecords.filter(
      (r) => r.userId === userId && r.date >= `${start.getFullYear()}-${String(start.getMonth()+1).padStart(2,"0")}-${String(start.getDate()).padStart(2,"0")}`
        && r.date <= `${end.getFullYear()}-${String(end.getMonth()+1).padStart(2,"0")}-${String(end.getDate()).padStart(2,"0")}`
    );
  }
  async getUsageByApp(userId: number, appId: number, start: Date, end: Date) {
    return (await this.getUsageByUserAndRange(userId, start, end)).filter((r) => r.appId === appId);
  }
  async getTotalUsageByUserAndDate(userId: number, date: Date) {
    const ds = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
    return this.usageRecords
      .filter((r) => r.userId === userId && r.date === ds)
      .reduce((acc, r) => acc + r.minutesUsed, 0);
  }

  // ---- Settings ----
  async getUserSettings(userId: number) {
    return this.userSettings.find((s) => s.userId === userId);
  }
  async upsertUserSettings(userId: number, data: Partial<InsertUserSettings>) {
    const existing = await this.getUserSettings(userId);
    if (existing) {
      Object.assign(existing, data, { updatedAt: new Date() });
      return existing;
    }
    const created: UserSetting = {
      id: this.seq(this.userSettings),
      userId,
      notificationsEnabled: true,
      aiCoachEnabled: true,
      weeklyReportEnabled: true,
      theme: "system",
      dataExportRequested: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...data,
    };
    this.userSettings.push(created);
    return created;
  }

  // ---- Activities ----
  async getActivities(userId: number) {
    return this.activities.filter((a) => a.userId === userId);
  }
  async getActivityById(id: number) {
    return this.activities.find((a) => a.id === id);
  }
  async createActivity(activity: InsertActivity) {
    const created: Activity = {
      ...activity,
      id: this.seq(this.activities),
      createdAt: new Date(),
      updatedAt: new Date(),
      isCompleted: false,
      isActive: true,
    } as any;
    this.activities.push(created);
    return created;
  }
  async updateActivity(id: number, data: Partial<Activity>) {
    const idx = this.activities.findIndex((a) => a.id === id);
    if (idx === -1) return undefined;
    this.activities[idx] = { ...this.activities[idx], ...data, updatedAt: new Date() };
    return this.activities[idx];
  }
  async deleteActivity(id: number) {
    this.activities = this.activities.filter((a) => a.id !== id);
    return true;
  }

  // ---- Activity sessions ----
  async createActivitySession(session: InsertActivitySession) {
    const created: ActivitySession = {
      ...session,
      id: this.seq(this.activitySessions),
      createdAt: new Date(),
      verified: false,
      elapsedMinutes: session.elapsedMinutes ?? 0,
    } as any;
    this.activitySessions.push(created);
    return created;
  }
  async getActivitySessionsByActivity(activityId: number) {
    return this.activitySessions.filter((s) => s.activityId === activityId);
  }
  async getActivitySessionById(id: number) {
    return this.activitySessions.find((s) => s.id === id);
  }
  async getActivitySessionsByUser(userId: number, start?: Date, end?: Date) {
    const actIds = new Set(this.activities.filter((a) => a.userId === userId).map((a) => a.id));
    let list = this.activitySessions.filter((s) => actIds.has(s.activityId));
    if (start) list = list.filter((s) => s.startedAt >= start);
    if (end) list = list.filter((s) => s.startedAt <= end);
    return list;
  }
  async getActiveSession(activityId: number) {
    const sessions = await this.getActivitySessionsByActivity(activityId);
    return sessions.sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime()).find((s) => s.endedAt === null || s.endedAt === undefined);
  }
  async endActivitySession(id: number, elapsedMinutes: number) {
    const idx = this.activitySessions.findIndex((s) => s.id === id);
    if (idx === -1) return undefined;
    const activityId = this.activitySessions[idx].activityId;
    const now = new Date();
    this.activitySessions = this.activitySessions.map((s) =>
      s.activityId === activityId && (s.endedAt === null || s.endedAt === undefined)
        ? { ...s, endedAt: now, elapsedMinutes: s.id === id ? elapsedMinutes : (s.elapsedMinutes ?? 0) }
        : s
    );
    return this.activitySessions.find((s) => s.id === id);
  }
  async verifyActivitySession(id: number, method: string, evidence?: string) {
    const idx = this.activitySessions.findIndex((s) => s.id === id);
    if (idx === -1) return undefined;
    this.activitySessions[idx] = { ...this.activitySessions[idx], verified: true, verificationMethod: method, evidence, verifiedAt: new Date() };
    return this.activitySessions[idx];
  }

  // ---- Gaming ----
  async getGamingConfig(userId: number) {
    return this.userGamingConfigs.find((c) => c.userId === userId);
  }
  async upsertGamingConfig(userId: number, data: Partial<InsertUserGamingConfig>) {
    const existing = await this.getGamingConfig(userId);
    if (existing) {
      Object.assign(existing, data, { updatedAt: new Date() });
      return existing;
    }
    const created: UserGamingConfig = {
      id: this.seq(this.userGamingConfigs),
      userId,
      dailyLimitMinutes: null,
      weeklyLimitMinutes: null,
      sessionLimitMinutes: null,
      mandatoryBreakMinutes: null,
      isEnabled: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...data,
    };
    this.userGamingConfigs.push(created);
    return created;
  }
  async createGamingSession(session: InsertGamingSession) {
    const created: GamingSession = {
      ...session,
      id: this.seq(this.gamingSessions),
      startedAt: session.startedAt ?? new Date(),
      minutes: 0,
      breakReminders: 0,
      createdAt: new Date(),
    } as any;
    this.gamingSessions.push(created);
    return created;
  }
  async getGamingSessionsByUser(userId: number, start?: Date, end?: Date) {
    let list = this.gamingSessions.filter((s) => s.userId === userId);
    if (start) list = list.filter((s) => s.startedAt >= start);
    if (end) list = list.filter((s) => s.startedAt <= end);
    return list.sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
  }
  async getActiveGamingSession(userId: number) {
    const sessions = await this.getGamingSessionsByUser(userId);
    return sessions.find((s) => s.endedAt === null || s.endedAt === undefined);
  }
  async endGamingSession(id: number, minutes: number, breakReminders: number) {
    const idx = this.gamingSessions.findIndex((s) => s.id === id);
    if (idx === -1) return undefined;
    this.gamingSessions[idx] = { ...this.gamingSessions[idx], endedAt: new Date(), minutes, breakReminders };
    return this.gamingSessions[idx];
  }

  // ---- Notifications ----
  async createNotification(n: InsertNotification) {
    const created: Notification = {
      ...n,
      id: this.seq(this.notifications),
      sent: false,
      read: false,
      createdAt: new Date(),
    } as any;
    this.notifications.push(created);
    return created;
  }
  async getNotificationsByUser(userId: number, unreadOnly = false) {
    let list = this.notifications.filter((n) => n.userId === userId);
    if (unreadOnly) list = list.filter((n) => !n.read);
    return list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  async markNotificationRead(id: number) {
    const n = this.notifications.find((x) => x.id === id);
    if (n) n.read = true;
    return true;
  }
  async getUnsentNotifications() {
    return this.notifications.filter((n) => !n.sent);
  }
  async markNotificationSent(id: number) {
    const n = this.notifications.find((x) => x.id === id);
    if (n) n.sent = true;
    return true;
  }

  // ---- Restriction ----
  async getEmergencyOverride(userId: number) {
    return this.emergencyOverrides.find(
      (o) => o.userId === userId && o.isActive && new Date(o.expiresAt) >= new Date()
    );
  }
  async createEmergencyOverride(o: InsertEmergencyOverride) {
    for (const ov of this.emergencyOverrides) if (ov.userId === o.userId) ov.isActive = false;
    const created: EmergencyOverride = { ...o, id: this.seq(this.emergencyOverrides), isActive: true, createdAt: new Date() };
    this.emergencyOverrides.push(created);
    return created;
  }
  async revokeEmergencyOverride(id: number) {
    const o = this.emergencyOverrides.find((x) => x.id === id);
    if (o) o.isActive = false;
    return true;
  }
  async getUserPause(userId: number) {
    return this.userPauses.find((p) => p.userId === userId);
  }
  async upsertUserPause(userId: number, data: InsertUserPause) {
    const existing = await this.getUserPause(userId);
    if (existing) {
      Object.assign(existing, data, { updatedAt: new Date() });
      return existing;
    }
    const created: UserPause = { id: this.seq(this.userPauses), userId, createdAt: new Date(), ...data };
    this.userPauses.push(created);
    return created;
  }

  // ---- Audit ----
  async createAuditLog(log: InsertAuditLog) {
    const created: AuditLog = { ...log, id: this.seq(this.auditLogs), createdAt: new Date() };
    this.auditLogs.push(created);
    return created;
  }
  async getAuditLogsByUser(userId: number, limit = 50) {
    return this.auditLogs.filter((l) => l.userId === userId).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit);
  }

  // ---- Chat ----
  async createChatSession(s: InsertChatSession) {
    const created: ChatSession = { ...s, id: this.seq(this.chatSessions), createdAt: new Date(), updatedAt: new Date() };
    this.chatSessions.push(created);
    return created;
  }
  async getChatSessionsByUserId(userId: number) {
    return this.chatSessions.filter((c) => c.userId === userId).sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }
  async getChatSessionById(id: number) {
    return this.chatSessions.find((c) => c.id === id);
  }
  async updateChatSession(id: number, title: string) {
    const c = this.chatSessions.find((x) => x.id === id);
    if (c) { c.title = title; c.updatedAt = new Date(); }
    return c;
  }
  async deleteChatSession(id: number) {
    this.chatSessions = this.chatSessions.filter((c) => c.id !== id);
    return true;
  }
  async addMessage(m: InsertMessage) {
    const created: DBMessage = { ...m, id: this.seq(this.messages), timestamp: new Date() };
    this.messages.push(created);
    return created;
  }
  async getMessagesByChatSessionId(chatSessionId: number) {
    return this.messages.filter((m) => m.chatSessionId === chatSessionId).sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }
  async deleteMessages(chatSessionId: number) {
    this.messages = this.messages.filter((m) => m.chatSessionId !== chatSessionId);
    return true;
  }

  // ---- Dashboard ----
  async getDashboardSummary(userId: number, date: Date) {
    const usage = await this.getUsageByUserAndDate(userId, date);
    let total = 0, social = 0, gaming = 0;
    for (const u of usage) {
      total += u.minutesUsed;
      const app = await this.getApplicationById(u.appId);
      if (app?.category === "social") social += u.minutesUsed;
      if (app?.category === "gaming") gaming += u.minutesUsed;
    }
    const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const sessions = await this.getActivitySessionsByUser(userId, startOfDay);
    const verified = sessions.filter((s) => s.verified);
    const productive = verified.reduce((acc, s) => acc + s.elapsedMinutes, 0);
    const acts = await this.getActivities(userId);
    const completed = acts.filter((a) => a.isCompleted).length;
    const uas = await this.getUserApplications(userId);
    let allowance = 0;
    for (const ua of uas) if (ua.dailyLimitMinutes) allowance += ua.dailyLimitMinutes;
    return {
      totalScreenTime: total,
      socialTime: social,
      gamingTime: gaming,
      productiveTime: productive,
      remainingAllowance: Math.max(0, allowance - total),
      tasksCompleted: completed,
      tasksTotal: acts.length,
    };
  }
}
