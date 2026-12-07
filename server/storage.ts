import { users, messages, chatSessions, type User, type InsertUser,
  type DBMessage, type InsertMessage, type ChatSession, type InsertChatSession, 
  type Message } from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, asc, sql, gte, lte, count, isNull } from "drizzle-orm";
import { hashPassword, comparePassword } from "./password";

// MediaBot tables
import {
  applications,
  userApplications,
  usageRecords,
  userSettings,
  activities,
  activitySessions,
  userGamingConfig,
  gamingSessions,
  notifications,
  emergencyOverrides,
  userPause,
  auditLogs,
  type Application, type InsertApplication,
  type UserApplication, type InsertUserApplication,
  type UsageRecord, type InsertUsageRecord,
  type UserSetting, type InsertUserSettings,  type Activity, type InsertActivity,
  type ActivitySession, type InsertActivitySession,
  type UserGamingConfig, type InsertUserGamingConfig,
  type GamingSession, type InsertGamingSession,
  type Notification, type InsertNotification,
  type EmergencyOverride, type InsertEmergencyOverride,
  type UserPause, type InsertUserPause,
  type AuditLog, type InsertAuditLog,
} from "@shared/schema";

// Storage interface
export interface IStorage {
  // --- User methods ---
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, data: Partial<User>): Promise<User | undefined>;
  deleteUser(id: number): Promise<boolean>;
  verifyPassword(id: number, password: string): Promise<boolean>;

  // --- Auth / session ---
  setResetToken(userId: number, token: string, expires: Date): Promise<void>;
  getUserByResetToken(token: string): Promise<User | undefined>;
  clearResetToken(userId: number): Promise<void>;

  // --- Chat session methods ---
  createChatSession(session: InsertChatSession): Promise<ChatSession>;
  getChatSessionsByUserId(userId: number): Promise<ChatSession[]>;
  getChatSessionById(id: number): Promise<ChatSession | undefined>;
  updateChatSession(id: number, title: string): Promise<ChatSession | undefined>;
  deleteChatSession(id: number): Promise<boolean>;

  // --- Message methods ---
  addMessage(message: InsertMessage): Promise<DBMessage>;
  getMessagesByChatSessionId(chatSessionId: number): Promise<DBMessage[]>;
  deleteMessages(chatSessionId: number): Promise<boolean>;

  // --- Applications ---
  getApplications(): Promise<Application[]>;
  getApplicationById(id: number): Promise<Application | undefined>;
  getApplicationByPackage(packageName: string): Promise<Application | undefined>;
  createApplication(app: InsertApplication): Promise<Application>;
  updateApplication(id: number, data: Partial<Application>): Promise<Application | undefined>;
  deleteApplication(id: number): Promise<boolean>;
  seedDefaultApplications(): Promise<void>;

  // --- User applications ---
  getUserApplications(userId: number): Promise<UserApplication[]>;
  getUserApplication(userId: number, appId: number): Promise<UserApplication | undefined>;
  upsertUserApplication(userId: number, appId: number, data: Partial<InsertUserApplication>): Promise<UserApplication>;
  deleteUserApplication(userId: number, appId: number): Promise<boolean>;

  // --- Usage records ---
  recordUsage(userId: number, appId: number, date: Date, minutes: number): Promise<UsageRecord>;
  getUsageByUserAndDate(userId: number, date: Date): Promise<UsageRecord[]>;
  getUsageByUserAndRange(userId: number, start: Date, end: Date): Promise<UsageRecord[]>;
  getUsageByApp(userId: number, appId: number, start: Date, end: Date): Promise<UsageRecord[]>;
  getTotalUsageByUserAndDate(userId: number, date: Date): Promise<number>;

  // --- User settings ---
  getUserSettings(userId: number): Promise<UserSetting | undefined>;
  upsertUserSettings(userId: number, data: Partial<InsertUserSettings>): Promise<UserSetting>;

  // --- Activities ---
  getActivities(userId: number): Promise<Activity[]>;
  getActivityById(id: number): Promise<Activity | undefined>;
  createActivity(activity: InsertActivity): Promise<Activity>;
  updateActivity(id: number, data: Partial<Activity>): Promise<Activity | undefined>;
  deleteActivity(id: number): Promise<boolean>;

  // --- Activity sessions ---
  createActivitySession(session: InsertActivitySession): Promise<ActivitySession>;
  getActivitySessionsByActivity(activityId: number): Promise<ActivitySession[]>;
  getActivitySessionById(id: number): Promise<ActivitySession | undefined>;
  getActivitySessionsByUser(userId: number, start?: Date, end?: Date): Promise<ActivitySession[]>;
  getActiveSession(activityId: number): Promise<ActivitySession | undefined>;
  endActivitySession(id: number, elapsedMinutes: number): Promise<ActivitySession | undefined>;
  verifyActivitySession(id: number, method: string, evidence?: string): Promise<ActivitySession | undefined>;

  // --- Gaming config ---
  getGamingConfig(userId: number): Promise<UserGamingConfig | undefined>;
  upsertGamingConfig(userId: number, data: Partial<InsertUserGamingConfig>): Promise<UserGamingConfig>;

  // --- Gaming sessions ---
  createGamingSession(session: InsertGamingSession): Promise<GamingSession>;
  getGamingSessionsByUser(userId: number, start?: Date, end?: Date): Promise<GamingSession[]>;
  getActiveGamingSession(userId: number): Promise<GamingSession | undefined>;
  endGamingSession(id: number, minutes: number, breakReminders: number): Promise<GamingSession | undefined>;

  // --- Notifications ---
  createNotification(n: InsertNotification): Promise<Notification>;
  getNotificationsByUser(userId: number, unreadOnly?: boolean): Promise<Notification[]>;
  markNotificationRead(id: number): Promise<boolean>;
  getUnsentNotifications(): Promise<Notification[]>;
  markNotificationSent(id: number): Promise<boolean>;

  // --- Restriction state ---
  getEmergencyOverride(userId: number): Promise<EmergencyOverride | undefined>;
  createEmergencyOverride(o: InsertEmergencyOverride): Promise<EmergencyOverride>;
  revokeEmergencyOverride(id: number): Promise<boolean>;
  getUserPause(userId: number): Promise<UserPause | undefined>;
  upsertUserPause(userId: number, data: InsertUserPause): Promise<UserPause>;

  // --- Audit ---
  createAuditLog(log: InsertAuditLog): Promise<AuditLog>;
  getAuditLogsByUser(userId: number, limit?: number): Promise<AuditLog[]>;

  // --- Dashboard aggregates ---
  getDashboardSummary(userId: number, date: Date): Promise<{
    totalScreenTime: number;
    socialTime: number;
    gamingTime: number;
    productiveTime: number;
    remainingAllowance: number;
    tasksCompleted: number;
    tasksTotal: number;
  }>;
}

export class DatabaseStorage implements IStorage {
  // --- Users ---
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUser(id: number, data: Partial<User>): Promise<User | undefined> {
    const [updated] = await db.update(users)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return updated;
  }

  async deleteUser(id: number): Promise<boolean> {
    await db.delete(users).where(eq(users.id, id));
    return true;
  }

  async verifyPassword(id: number, password: string): Promise<boolean> {
    const user = await this.getUser(id);
    if (!user) return false;
    return await comparePassword(password, user.passwordHash);
  }

  // --- Auth / reset tokens ---
  async setResetToken(userId: number, token: string, expires: Date): Promise<void> {
    await db.update(users)
      .set({ passwordResetToken: token, passwordResetExpires: expires })
      .where(eq(users.id, userId));
  }

  async getUserByResetToken(token: string): Promise<User | undefined> {
    const [user] = await db.select()
      .from(users)
      .where(and(eq(users.passwordResetToken, token), gte(users.passwordResetExpires, new Date())));
    return user;
  }

  async clearResetToken(userId: number): Promise<void> {
    await db.update(users)
      .set({ passwordResetToken: null, passwordResetExpires: null })
      .where(eq(users.id, userId));
  }

  // --- Chat sessions ---
  async createChatSession(session: InsertChatSession): Promise<ChatSession> {
    const [newSession] = await db.insert(chatSessions).values(session).returning();
    return newSession;
  }

  async getChatSessionsByUserId(userId: number): Promise<ChatSession[]> {
    return await db.select()
      .from(chatSessions)
      .where(eq(chatSessions.userId, userId))
      .orderBy(desc(chatSessions.updatedAt));
  }

  async getChatSessionById(id: number): Promise<ChatSession | undefined> {
    const [session] = await db.select()
      .from(chatSessions)
      .where(eq(chatSessions.id, id));
    return session;
  }

  async updateChatSession(id: number, title: string): Promise<ChatSession | undefined> {
    const [updatedSession] = await db.update(chatSessions)
      .set({ title, updatedAt: new Date() })
      .where(eq(chatSessions.id, id))
      .returning();
    return updatedSession;
  }

  async deleteChatSession(id: number): Promise<boolean> {
    await db.delete(chatSessions).where(eq(chatSessions.id, id));
    return true;
  }

  // --- Messages ---
  async addMessage(message: InsertMessage): Promise<DBMessage> {
    const [newMessage] = await db.insert(messages).values(message).returning();
    if (message.chatSessionId) {
      await db.update(chatSessions)
        .set({ updatedAt: new Date() })
        .where(eq(chatSessions.id, message.chatSessionId));
    }
    return newMessage;
  }

  async getMessagesByChatSessionId(chatSessionId: number): Promise<DBMessage[]> {
    return await db.select()
      .from(messages)
      .where(eq(messages.chatSessionId, chatSessionId))
      .orderBy(messages.timestamp);
  }

  async deleteMessages(chatSessionId: number): Promise<boolean> {
    await db.delete(messages).where(eq(messages.chatSessionId, chatSessionId));
    return true;
  }

  // --- Applications ---
  async getApplications(): Promise<Application[]> {
    return await db.select().from(applications).orderBy(asc(applications.name));
  }

  async getApplicationById(id: number): Promise<Application | undefined> {
    const [app] = await db.select().from(applications).where(eq(applications.id, id));
    return app;
  }

  async getApplicationByPackage(packageName: string): Promise<Application | undefined> {
    const [app] = await db.select().from(applications).where(eq(applications.packageName, packageName));
    return app;
  }

  async createApplication(app: InsertApplication): Promise<Application> {
    const [created] = await db.insert(applications).values(app).returning();
    return created;
  }

  async updateApplication(id: number, data: Partial<Application>): Promise<Application | undefined> {
    const [updated] = await db.update(applications)
      .set(data)
      .where(eq(applications.id, id))
      .returning();
    return updated;
  }

  async deleteApplication(id: number): Promise<boolean> {
    await db.delete(applications).where(eq(applications.id, id));
    return true;
  }

  async seedDefaultApplications(): Promise<void> {
    const existing = await db.select().from(applications);
    if (existing.length > 0) return;

    const defaults: InsertApplication[] = [
      { name: "Instagram", packageName: "com.instagram.android", bundleId: "com.burbn.instagram", category: "social", isSystem: false },
      { name: "Facebook", packageName: "com.facebook.katana", bundleId: "com.facebook.Facebook", category: "social", isSystem: false },
      { name: "TikTok", packageName: "com.zhiliaoapp.musically", bundleId: "com.tiktok.tiktok", category: "entertainment", isSystem: false },
      { name: "X", packageName: "com.twitter.android", bundleId: "com.atebits.Tweetie2", category: "social", isSystem: false },
      { name: "Snapchat", packageName: "com.snapchat.android", bundleId: "com.toysgroup.group55", category: "communication", isSystem: false },
      { name: "YouTube", packageName: "com.google.android.youtube", bundleId: "com.google.ios.youtube", category: "entertainment", isSystem: false },
      { name: "Reddit", packageName: "com.reddit.frontpage", bundleId: "com.reddit.Reddit", category: "social", isSystem: false },
      { name: "Games", packageName: null, bundleId: null, category: "gaming", isSystem: true },
    ];

    await db.insert(applications).values(defaults);
  }

  // --- User applications ---
  async getUserApplications(userId: number): Promise<UserApplication[]> {
    return await db.select()
      .from(userApplications)
      .where(eq(userApplications.userId, userId))
      .orderBy(asc(userApplications.id));
  }

  async getUserApplication(userId: number, appId: number): Promise<UserApplication | undefined> {
    const [ua] = await db.select()
      .from(userApplications)
      .where(and(eq(userApplications.userId, userId), eq(userApplications.appId, appId)));
    return ua;
  }

  async upsertUserApplication(userId: number, appId: number, data: Partial<InsertUserApplication>): Promise<UserApplication> {
    const existing = await this.getUserApplication(userId, appId);
    if (existing) {
      const [updated] = await db.update(userApplications)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(userApplications.userId, userId), eq(userApplications.appId, appId)))
        .returning();
      return updated;
    }
    const [created] = await db.insert(userApplications)
      .values({ userId, appId, ...data })
      .returning();
    return created;
  }

  async deleteUserApplication(userId: number, appId: number): Promise<boolean> {
    await db.delete(userApplications)
      .where(and(eq(userApplications.userId, userId), eq(userApplications.appId, appId)));
    return true;
  }

  // --- Usage records ---
  async recordUsage(userId: number, appId: number, date: Date, minutes: number): Promise<UsageRecord> {
    const dateStr = toDateString(date);
    const existing = await db.select()
      .from(usageRecords)
      .where(and(eq(usageRecords.userId, userId), eq(usageRecords.appId, appId), eq(usageRecords.date, dateStr)));

    if (existing.length > 0) {
      const [updated] = await db.update(usageRecords)
        .set({ minutesUsed: sql`${usageRecords.minutesUsed} + ${minutes}`, lastUpdated: new Date() })
        .where(eq(usageRecords.id, existing[0].id))
        .returning();
      return updated;
    }

    const [created] = await db.insert(usageRecords)
      .values({ userId, appId, date: dateStr, minutesUsed: minutes })
      .returning();
    return created;
  }

  async getUsageByUserAndDate(userId: number, date: Date): Promise<UsageRecord[]> {
    const dateStr = toDateString(date);
    return await db.select()
      .from(usageRecords)
      .where(and(eq(usageRecords.userId, userId), eq(usageRecords.date, dateStr)));
  }

  async getUsageByUserAndRange(userId: number, start: Date, end: Date): Promise<UsageRecord[]> {
    return await db.select()
      .from(usageRecords)
      .where(and(eq(usageRecords.userId, userId), gte(usageRecords.date, toDateString(start)), lte(usageRecords.date, toDateString(end))));
  }

  async getUsageByApp(userId: number, appId: number, start: Date, end: Date): Promise<UsageRecord[]> {
    return await db.select()
      .from(usageRecords)
      .where(and(eq(usageRecords.userId, userId), eq(usageRecords.appId, appId), gte(usageRecords.date, toDateString(start)), lte(usageRecords.date, toDateString(end))));
  }

  async getTotalUsageByUserAndDate(userId: number, date: Date): Promise<number> {
    const dateStr = toDateString(date);
    const result = await db.select({ total: sql<number>`COALESCE(SUM(${usageRecords.minutesUsed}), 0)` })
      .from(usageRecords)
      .where(and(eq(usageRecords.userId, userId), eq(usageRecords.date, dateStr)));
    return Number(result[0]?.total || 0);
  }

  // --- User settings ---
  async getUserSettings(userId: number): Promise<UserSetting | undefined> {
    const [settings] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));
    return settings;
  }

  async upsertUserSettings(userId: number, data: Partial<InsertUserSettings>): Promise<UserSetting> {
    const existing = await this.getUserSettings(userId);
    if (existing) {
      const [updated] = await db.update(userSettings)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(userSettings.userId, userId))
        .returning();
      return updated;
    }
    const [created] = await db.insert(userSettings).values({ userId, ...data }).returning();
    return created;
  }

  // --- Activities ---
  async getActivities(userId: number): Promise<Activity[]> {
    return await db.select()
      .from(activities)
      .where(eq(activities.userId, userId))
      .orderBy(asc(activities.startTime));
  }

  async getActivityById(id: number): Promise<Activity | undefined> {
    const [activity] = await db.select().from(activities).where(eq(activities.id, id));
    return activity;
  }

  async createActivity(activity: InsertActivity): Promise<Activity> {
    const [created] = await db.insert(activities).values(activity).returning();
    return created;
  }

  async updateActivity(id: number, data: Partial<Activity>): Promise<Activity | undefined> {
    const [updated] = await db.update(activities)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(activities.id, id))
      .returning();
    return updated;
  }

  async deleteActivity(id: number): Promise<boolean> {
    await db.delete(activities).where(eq(activities.id, id));
    return true;
  }

  // --- Activity sessions ---
  async createActivitySession(session: InsertActivitySession): Promise<ActivitySession> {
    const [created] = await db.insert(activitySessions).values(session).returning();
    return created;
  }

  async getActivitySessionsByActivity(activityId: number): Promise<ActivitySession[]> {
    return await db.select()
      .from(activitySessions)
      .where(eq(activitySessions.activityId, activityId))
      .orderBy(desc(activitySessions.startedAt));
  }

  async getActivitySessionById(id: number): Promise<ActivitySession | undefined> {
    const [session] = await db.select().from(activitySessions).where(eq(activitySessions.id, id));
    return session;
  }

  async getActivitySessionsByUser(userId: number, start?: Date, end?: Date): Promise<ActivitySession[]> {
    const conditions = [eq(activities.userId, userId)];
    if (start) conditions.push(gte(activitySessions.startedAt, start));
    if (end) conditions.push(lte(activitySessions.startedAt, end));
    const rows = await db.select()
      .from(activitySessions)
      .innerJoin(activities, eq(activitySessions.activityId, activities.id))
      .where(and(...conditions))
      .orderBy(desc(activitySessions.startedAt));
    return rows.map(r => r.activity_sessions);
  }

  async getActiveSession(activityId: number): Promise<ActivitySession | undefined> {
    const [session] = await db.select()
      .from(activitySessions)
      .where(and(eq(activitySessions.activityId, activityId), isNull(activitySessions.endedAt)))
      .orderBy(desc(activitySessions.startedAt));
    return session;
  }

  async endActivitySession(id: number, elapsedMinutes: number): Promise<ActivitySession | undefined> {
    const [updated] = await db.update(activitySessions)
      .set({ endedAt: new Date(), elapsedMinutes })
      .where(eq(activitySessions.id, id))
      .returning();
    return updated;
  }

  async verifyActivitySession(id: number, method: string, evidence?: string): Promise<ActivitySession | undefined> {
    const [updated] = await db.update(activitySessions)
      .set({ verified: true, verificationMethod: method as any, evidence, verifiedAt: new Date() })
      .where(eq(activitySessions.id, id))
      .returning();
    return updated;
  }

  // --- Gaming config ---
  async getGamingConfig(userId: number): Promise<UserGamingConfig | undefined> {
    const [config] = await db.select().from(userGamingConfig).where(eq(userGamingConfig.userId, userId));
    return config;
  }

  async upsertGamingConfig(userId: number, data: Partial<InsertUserGamingConfig>): Promise<UserGamingConfig> {
    const existing = await this.getGamingConfig(userId);
    if (existing) {
      const [updated] = await db.update(userGamingConfig)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(userGamingConfig.userId, userId))
        .returning();
      return updated;
    }
    const [created] = await db.insert(userGamingConfig).values({ userId, ...data }).returning();
    return created;
  }

  // --- Gaming sessions ---
  async createGamingSession(session: InsertGamingSession): Promise<GamingSession> {
    const [created] = await db.insert(gamingSessions).values(session).returning();
    return created;
  }

  async getGamingSessionsByUser(userId: number, start?: Date, end?: Date): Promise<GamingSession[]> {
    const conditions = [eq(gamingSessions.userId, userId)];
    if (start) conditions.push(gte(gamingSessions.startedAt, start));
    if (end) conditions.push(lte(gamingSessions.startedAt, end));
    return await db.select()
      .from(gamingSessions)
      .where(and(...conditions))
      .orderBy(desc(gamingSessions.startedAt));
  }

  async getActiveGamingSession(userId: number): Promise<GamingSession | undefined> {
    const [session] = await db.select()
      .from(gamingSessions)
      .where(and(eq(gamingSessions.userId, userId), isNull(gamingSessions.endedAt)))
      .orderBy(desc(gamingSessions.startedAt));
    return session;
  }

  async endGamingSession(id: number, minutes: number, breakReminders: number): Promise<GamingSession | undefined> {
    const [updated] = await db.update(gamingSessions)
      .set({ endedAt: new Date(), minutes, breakReminders })
      .where(eq(gamingSessions.id, id))
      .returning();
    return updated;
  }

  // --- Notifications ---
  async createNotification(n: InsertNotification): Promise<Notification> {
    const [created] = await db.insert(notifications).values(n).returning();
    return created;
  }

  async getNotificationsByUser(userId: number, unreadOnly = false): Promise<Notification[]> {
    const conditions = [eq(notifications.userId, userId)];
    if (unreadOnly) conditions.push(eq(notifications.read, false));
    return await db.select()
      .from(notifications)
      .where(and(...conditions))
      .orderBy(desc(notifications.createdAt));
  }

  async markNotificationRead(id: number): Promise<boolean> {
    await db.update(notifications).set({ read: true }).where(eq(notifications.id, id));
    return true;
  }

  async getUnsentNotifications(): Promise<Notification[]> {
    return await db.select()
      .from(notifications)
      .where(eq(notifications.sent, false))
      .orderBy(asc(notifications.scheduledFor));
  }

  async markNotificationSent(id: number): Promise<boolean> {
    await db.update(notifications).set({ sent: true }).where(eq(notifications.id, id));
    return true;
  }

  // --- Restriction state ---
  async getEmergencyOverride(userId: number): Promise<EmergencyOverride | undefined> {
    const [override] = await db.select()
      .from(emergencyOverrides)
      .where(and(eq(emergencyOverrides.userId, userId), eq(emergencyOverrides.isActive, true), gte(emergencyOverrides.expiresAt, new Date())));
    return override;
  }

  async createEmergencyOverride(o: InsertEmergencyOverride): Promise<EmergencyOverride> {
    // Revoke any existing active override first
    await db.update(emergencyOverrides)
      .set({ isActive: false })
      .where(eq(emergencyOverrides.userId, o.userId));
    const [created] = await db.insert(emergencyOverrides).values({ ...o, isActive: true }).returning();
    return created;
  }

  async revokeEmergencyOverride(id: number): Promise<boolean> {
    await db.update(emergencyOverrides).set({ isActive: false }).where(eq(emergencyOverrides.id, id));
    return true;
  }

  async getUserPause(userId: number): Promise<UserPause | undefined> {
    const [pause] = await db.select().from(userPause).where(eq(userPause.userId, userId));
    return pause;
  }

  async upsertUserPause(userId: number, data: InsertUserPause): Promise<UserPause> {
    const existing = await this.getUserPause(userId);
    if (existing) {
      const [updated] = await db.update(userPause)
        .set({ ...data })
        .where(eq(userPause.userId, userId))
        .returning();
      return updated;
    }
    const [created] = await db.insert(userPause).values(data).returning();
    return created;
  }

  // --- Audit ---
  async createAuditLog(log: InsertAuditLog): Promise<AuditLog> {
    const [created] = await db.insert(auditLogs).values(log).returning();
    return created;
  }

  async getAuditLogsByUser(userId: number, limit = 50): Promise<AuditLog[]> {
    return await db.select()
      .from(auditLogs)
      .where(eq(auditLogs.userId, userId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit);
  }

  // --- Dashboard ---
  async getDashboardSummary(userId: number, date: Date) {
    const dateStr = toDateString(date);
    const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());

    const usage = await db.select({
      appId: usageRecords.appId,
      minutes: usageRecords.minutesUsed,
    })
      .from(usageRecords)
      .where(and(eq(usageRecords.userId, userId), eq(usageRecords.date, dateStr)));

    let totalScreenTime = 0;
    let socialTime = 0;
    let gamingTime = 0;

    const appIds = usage.map(u => u.appId).filter((id, i, arr) => arr.indexOf(id) === i);
    const apps = await db.select().from(applications).where(sql`${applications.id} = ANY(${appIds})`);
    const appMap = new Map(apps.map(a => [a.id, a]));

    for (const u of usage) {
      totalScreenTime += u.minutes;
      const app = appMap.get(u.appId);
      if (app?.category === "social") socialTime += u.minutes;
      if (app?.category === "gaming") gamingTime += u.minutes;
    }

    const productiveTime = await db.select({ total: sql<number>`COALESCE(SUM(${activitySessions.elapsedMinutes}), 0)` })
      .from(activitySessions)
      .innerJoin(activities, eq(activitySessions.activityId, activities.id))
      .where(and(eq(activities.userId, userId), eq(activitySessions.verified, true), gte(activitySessions.startedAt, startOfDay)));

    const tasks = await db.select()
      .from(activities)
      .where(eq(activities.userId, userId));
    const tasksCompleted = tasks.filter(t => t.isCompleted).length;

    // Daily allowance from user applications
    const userApps = await this.getUserApplications(userId);
    let dailyAllowance = 0;
    for (const ua of userApps) {
      if (ua.dailyLimitMinutes) dailyAllowance += ua.dailyLimitMinutes;
    }
    const remainingAllowance = Math.max(0, dailyAllowance - totalScreenTime);

    return {
      totalScreenTime,
      socialTime,
      gamingTime,
      productiveTime: Number(productiveTime[0]?.total || 0),
      remainingAllowance,
      tasksCompleted,
      tasksTotal: tasks.length,
    };
  }
}

export const storage = new DatabaseStorage();

// Helper: convert a Date to YYYY-MM-DD string for PgDateString columns
function toDateString(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// ============================================================================
// Password hashing (imported from server/password.ts for local use)
// ============================================================================
