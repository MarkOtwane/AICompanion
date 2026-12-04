import { pgTable, text, serial, timestamp, varchar, primaryKey, integer, boolean, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

// ============================================================================
// Existing tables (preserved)
// ============================================================================

// User table
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  email: text("email").unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").default("user").notNull(), // "user" | "admin"
  isActive: boolean("is_active").default(true).notNull(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  passwordResetToken: text("password_reset_token"),
  passwordResetExpires: timestamp("password_reset_expires"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  email: true,
  passwordHash: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Auth credential schema (for login)
export const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters").max(30),
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});
export type RegisterInput = z.infer<typeof registerSchema>;

// Chat sessions table
export const chatSessions = pgTable("chat_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  title: text("title").default("New Chat").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertChatSessionSchema = createInsertSchema(chatSessions).pick({
  userId: true,
  title: true,
});

export type InsertChatSession = z.infer<typeof insertChatSessionSchema>;
export type ChatSession = typeof chatSessions.$inferSelect;

// Messages table
export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  content: text("content").notNull(),
  role: varchar("role", { length: 10 }).notNull(), // Either "user" or "assistant"
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  chatSessionId: integer("chat_session_id").references(() => chatSessions.id, { onDelete: "cascade" }),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
});

export const insertMessageSchema = createInsertSchema(messages).pick({
  content: true,
  role: true,
  userId: true,
  chatSessionId: true,
});

export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type DBMessage = typeof messages.$inferSelect;

// ============================================================================
// MediaBot: Application management
// ============================================================================

export const appCategoryEnum = z.enum([
  "social",
  "gaming",
  "productivity",
  "entertainment",
  "communication",
  "other",
]);
export type AppCategory = z.infer<typeof appCategoryEnum>;

export const applications = pgTable("applications", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  packageName: text("package_name"), // Android package name
  bundleId: text("bundle_id"), // iOS bundle identifier
  category: text("category", { enum: ["social", "gaming", "productivity", "entertainment", "communication", "other"] }).notNull(),
  iconUrl: text("icon_url"),
  isSystem: boolean("is_system").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertApplicationSchema = createInsertSchema(applications).pick({
  name: true,
  packageName: true,
  bundleId: true,
  category: true,
  iconUrl: true,
  isSystem: true,
});

export type InsertApplication = z.infer<typeof insertApplicationSchema>;
export type Application = typeof applications.$inferSelect;

// User's managed applications with per-app restrictions
export const userApplications = pgTable("user_applications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  appId: integer("app_id").references(() => applications.id, { onDelete: "cascade" }).notNull(),
  dailyLimitMinutes: integer("daily_limit_minutes"), // null = no limit
  allowedStart: text("allowed_start"), // "HH:MM" 24h
  allowedEnd: text("allowed_end"), // "HH:MM" 24h
  isRestricted: boolean("is_restricted").default(false).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertUserApplicationSchema = createInsertSchema(userApplications).pick({
  userId: true,
  appId: true,
  dailyLimitMinutes: true,
  allowedStart: true,
  allowedEnd: true,
  isRestricted: true,
  isActive: true,
});

export type InsertUserApplication = z.infer<typeof insertUserApplicationSchema>;
export type UserApplication = typeof userApplications.$inferSelect;

// ============================================================================
// MediaBot: Usage monitoring
// ============================================================================

export const usageRecords = pgTable("usage_records", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  appId: integer("app_id").references(() => applications.id, { onDelete: "cascade" }).notNull(),
  date: date("date").notNull(),
  minutesUsed: integer("minutes_used").default(0).notNull(),
  lastUpdated: timestamp("last_updated").defaultNow().notNull(),
});

export const insertUsageRecordSchema = createInsertSchema(usageRecords).pick({
  userId: true,
  appId: true,
  date: true,
  minutesUsed: true,
});

export type InsertUsageRecord = z.infer<typeof insertUsageRecordSchema>;
export type UsageRecord = typeof usageRecords.$inferSelect;

// ============================================================================
// MediaBot: User settings / preferences
// ============================================================================

export const userSettings = pgTable("user_settings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull().unique(),
  notificationsEnabled: boolean("notifications_enabled").default(true).notNull(),
  aiCoachEnabled: boolean("ai_coach_enabled").default(true).notNull(),
  weeklyReportEnabled: boolean("weekly_report_enabled").default(true).notNull(),
  theme: text("theme").default("system").notNull(), // system | light | dark
  dataExportRequested: boolean("data_export_requested").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertUserSettingsSchema = createInsertSchema(userSettings).pick({
  userId: true,
  notificationsEnabled: true,
  aiCoachEnabled: true,
  weeklyReportEnabled: true,
  theme: true,
});

export type InsertUserSettings = z.infer<typeof insertUserSettingsSchema>;
export type UserSetting = typeof userSettings.$inferSelect;

// ============================================================================
// MediaBot: Productive activities / tasks
// ============================================================================

export const verificationMethodEnum = z.enum(["timed", "confirmation", "quiz", "summary", "image"]);
export type VerificationMethod = z.infer<typeof verificationMethodEnum>;

export const priorityEnum = z.enum(["low", "medium", "high"]);
export type Priority = z.infer<typeof priorityEnum>;

export const activities = pgTable("activities", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  description: text("description"),
  startTime: text("start_time"), // "HH:MM"
  durationMinutes: integer("duration_minutes").notNull(),
  priority: text("priority", { enum: ["low", "medium", "high"] }).default("medium").notNull(),
  verificationMethod: text("verification_method", { enum: ["timed", "confirmation", "quiz", "summary", "image"] }).default("timed").notNull(),
  isCompleted: boolean("is_completed").default(false).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertActivitySchema = createInsertSchema(activities).pick({
  userId: true,
  name: true,
  description: true,
  startTime: true,
  durationMinutes: true,
  priority: true,
  verificationMethod: true,
  isActive: true,
});

export type InsertActivity = z.infer<typeof insertActivitySchema>;
export type Activity = typeof activities.$inferSelect;

export const activitySessions = pgTable("activity_sessions", {
  id: serial("id").primaryKey(),
  activityId: integer("activity_id").references(() => activities.id, { onDelete: "cascade" }).notNull(),
  startedAt: timestamp("started_at").notNull(),
  endedAt: timestamp("ended_at"),
  elapsedMinutes: integer("elapsed_minutes").default(0).notNull(),
  verified: boolean("verified").default(false).notNull(),
  verificationMethod: text("verification_method", { enum: ["timed", "confirmation", "quiz", "summary", "image"] }),
  evidence: text("evidence"), // summary text, image path, quiz score
  verifiedAt: timestamp("verified_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertActivitySessionSchema = createInsertSchema(activitySessions).pick({
  activityId: true,
  startedAt: true,
  endedAt: true,
  elapsedMinutes: true,
  verified: true,
  verificationMethod: true,
  evidence: true,
});

export type InsertActivitySession = z.infer<typeof insertActivitySessionSchema>;
export type ActivitySession = typeof activitySessions.$inferSelect;

// ============================================================================
// MediaBot: Gaming management
// ============================================================================

export const userGamingConfig = pgTable("user_gaming_config", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull().unique(),
  dailyLimitMinutes: integer("daily_limit_minutes"),
  weeklyLimitMinutes: integer("weekly_limit_minutes"),
  sessionLimitMinutes: integer("session_limit_minutes"),
  mandatoryBreakMinutes: integer("mandatory_break_minutes"), // minutes of play before a break
  isEnabled: boolean("is_enabled").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertUserGamingConfigSchema = createInsertSchema(userGamingConfig).pick({
  userId: true,
  dailyLimitMinutes: true,
  weeklyLimitMinutes: true,
  sessionLimitMinutes: true,
  mandatoryBreakMinutes: true,
  isEnabled: true,
});

export type InsertUserGamingConfig = z.infer<typeof insertUserGamingConfigSchema>;
export type UserGamingConfig = typeof userGamingConfig.$inferSelect;

export const gamingSessions = pgTable("gaming_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  appId: integer("app_id").references(() => applications.id, { onDelete: "set null" }),
  startedAt: timestamp("started_at").notNull(),
  endedAt: timestamp("ended_at"),
  minutes: integer("minutes").default(0).notNull(),
  breakReminders: integer("break_reminders").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertGamingSessionSchema = createInsertSchema(gamingSessions).pick({
  userId: true,
  appId: true,
  startedAt: true,
  endedAt: true,
  minutes: true,
  breakReminders: true,
});

export type InsertGamingSession = z.infer<typeof insertGamingSessionSchema>;
export type GamingSession = typeof gamingSessions.$inferSelect;

// ============================================================================
// MediaBot: Notifications
// ============================================================================

export const notificationTypeEnum = z.enum([
  "limit_warning",
  "limit_reached",
  "activity_reminder",
  "task_completed",
  "break_reminder",
  "restriction",
  "daily_summary",
  "weekly_summary",
]);
export type NotificationType = z.infer<typeof notificationTypeEnum>;

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  type: text("type", { enum: ["limit_warning", "limit_reached", "activity_reminder", "task_completed", "break_reminder", "restriction", "daily_summary", "weekly_summary"] }).notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  scheduledFor: timestamp("scheduled_for").notNull(),
  sent: boolean("sent").default(false).notNull(),
  read: boolean("read").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertNotificationSchema = createInsertSchema(notifications).pick({
  userId: true,
  type: true,
  title: true,
  body: true,
  scheduledFor: true,
});

export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;

// ============================================================================
// MediaBot: Restriction overrides & pauses
// ============================================================================

export const emergencyOverrides = pgTable("emergency_overrides", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  reason: text("reason").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  isActive: boolean("is_active").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertEmergencyOverrideSchema = createInsertSchema(emergencyOverrides).pick({
  userId: true,
  reason: true,
  expiresAt: true,
});

export type InsertEmergencyOverride = z.infer<typeof insertEmergencyOverrideSchema>;
export type EmergencyOverride = typeof emergencyOverrides.$inferSelect;

export const userPause = pgTable("user_pause", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull().unique(),
  isPaused: boolean("is_paused").default(false).notNull(),
  pausedAt: timestamp("paused_at"),
  expiresAt: timestamp("expires_at"),
  reason: text("reason"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertUserPauseSchema = createInsertSchema(userPause).pick({
  userId: true,
  isPaused: true,
  expiresAt: true,
  reason: true,
});

export type InsertUserPause = z.infer<typeof insertUserPauseSchema>;
export type UserPause = typeof userPause.$inferSelect;

// ============================================================================
// MediaBot: Audit log
// ============================================================================

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  details: text("details"),
  ipAddress: text("ip_address"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertAuditLogSchema = createInsertSchema(auditLogs).pick({
  userId: true,
  action: true,
  details: true,
  ipAddress: true,
});

export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLog = typeof auditLogs.$inferSelect;

// ============================================================================
// Frontend-compatible schemas
// ============================================================================

export const messageSchema = z.object({
  id: z.string().or(z.number().transform(n => n.toString())),
  content: z.string(),
  role: z.enum(["user", "assistant"]),
  timestamp: z.date().or(z.string().transform(str => new Date(str))),
});

export type Message = z.infer<typeof messageSchema>;

export const chatSessionSchema = z.object({
  id: z.string().or(z.number().transform(n => n.toString())),
  username: z.string(),
  messages: z.array(messageSchema),
  createdAt: z.date().or(z.string().transform(str => new Date(str))),
  updatedAt: z.date().or(z.string().transform(str => new Date(str))),
});

// OpenAI request schema
export const openAIRequestSchema = z.object({
  message: z.string().min(1, "Message cannot be empty"),
  username: z.string().min(1, "Username is required"),
});

export type OpenAIRequest = z.infer<typeof openAIRequestSchema>;

// ============================================================================
// Relations
// ============================================================================

export const usersRelations = relations(users, ({ many }) => ({
  messages: many(messages),
  chatSessions: many(chatSessions),
  userApplications: many(userApplications),
  usageRecords: many(usageRecords),
  userSettings: many(userSettings),
  activities: many(activities),
  gamingSessions: many(gamingSessions),
  notifications: many(notifications),
  emergencyOverrides: many(emergencyOverrides),
  userPauses: many(userPause),
  auditLogs: many(auditLogs),
}));

export const chatSessionsRelations = relations(chatSessions, ({ one, many }) => ({
  user: one(users, {
    fields: [chatSessions.userId],
    references: [users.id],
  }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  user: one(users, {
    fields: [messages.userId],
    references: [users.id],
  }),
  chatSession: one(chatSessions, {
    fields: [messages.chatSessionId],
    references: [chatSessions.id],
  }),
}));

export const applicationsRelations = relations(applications, ({ many }) => ({
  userApplications: many(userApplications),
  usageRecords: many(usageRecords),
  gamingSessions: many(gamingSessions),
}));

export const userApplicationsRelations = relations(userApplications, ({ one }) => ({
  user: one(users, {
    fields: [userApplications.userId],
    references: [users.id],
  }),
  app: one(applications, {
    fields: [userApplications.appId],
    references: [applications.id],
  }),
}));

export const usageRecordsRelations = relations(usageRecords, ({ one }) => ({
  user: one(users, {
    fields: [usageRecords.userId],
    references: [users.id],
  }),
  app: one(applications, {
    fields: [usageRecords.appId],
    references: [applications.id],
  }),
}));

export const activitiesRelations = relations(activities, ({ one, many }) => ({
  user: one(users, {
    fields: [activities.userId],
    references: [users.id],
  }),
  sessions: many(activitySessions),
}));

export const activitySessionsRelations = relations(activitySessions, ({ one }) => ({
  activity: one(activities, {
    fields: [activitySessions.activityId],
    references: [activities.id],
  }),
}));

export const userGamingConfigRelations = relations(userGamingConfig, ({ one }) => ({
  user: one(users, {
    fields: [userGamingConfig.userId],
    references: [users.id],
  }),
}));

export const gamingSessionsRelations = relations(gamingSessions, ({ one }) => ({
  user: one(users, {
    fields: [gamingSessions.userId],
    references: [users.id],
  }),
  app: one(applications, {
    fields: [gamingSessions.appId],
    references: [applications.id],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
}));

export const emergencyOverridesRelations = relations(emergencyOverrides, ({ one }) => ({
  user: one(users, {
    fields: [emergencyOverrides.userId],
    references: [users.id],
  }),
}));

export const userPauseRelations = relations(userPause, ({ one }) => ({
  user: one(users, {
    fields: [userPause.userId],
    references: [users.id],
  }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  user: one(users, {
    fields: [auditLogs.userId],
    references: [users.id],
  }),
}));
