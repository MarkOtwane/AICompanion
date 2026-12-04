import { z } from "zod";

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || "http://localhost:5000";

export type User = {
  id: number;
  username: string;
  email: string | null;
};

export type Application = {
  id: number;
  name: string;
  category: string;
  packageName: string | null;
  isRestricted: boolean;
};

export type UserApplication = {
  id: number;
  userId: number;
  appId: number;
  dailyLimitMinutes: number | null;
  allowedStart: string | null;
  allowedEnd: string | null;
  isRestricted: boolean;
  application?: Application;
};

export type UsageRecord = {
  id: number;
  userId: number;
  appId: number;
  date: string;
  minutesUsed: number;
  createdAt: string;
  updatedAt: string;
};

export type DashboardSummary = {
  totalScreenTime: number;
  socialTime: number;
  gamingTime: number;
  productiveTime: number;
  tasksCompleted: number;
  tasksTotal: number;
  remainingAllowance: number;
};

export type RestrictionInput = {
  appId: number;
  appName: string;
  category: string;
  isRestricted: boolean;
  dailyLimitMinutes: number | null;
  usedMinutes: number;
  allowedStart: string | null;
  allowedEnd: string | null;
};

export type RestrictionResult = {
  appId: number;
  restricted: boolean;
  reason: string | null;
  remainingMinutes: number | null;
  withinAllowedPeriod: boolean;
};

export type RestrictionStatus = {
  isPaused: boolean;
  isOverrideActive: boolean;
  override: EmergencyOverride | null;
  pause: UserPause | null;
  restrictions: RestrictionResult[];
  gaming: GamingStatus;
};

export type UserPause = {
  id: number;
  userId: number;
  isPaused: boolean;
  expiresAt: string | null;
  reason: string | null;
  createdAt: string;
};

export type EmergencyOverride = {
  id: number;
  userId: number;
  reason: string;
  expiresAt: string;
  createdAt: string;
  isActive: boolean;
};

export type Activity = {
  id: number;
  userId: number;
  name: string;
  description: string | null;
  startTime: string | null;
  durationMinutes: number;
  priority: string;
  verificationMethod: string;
  isCompleted: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ActivitySession = {
  id: number;
  activityId: number;
  startedAt: string;
  endedAt: string | null;
  elapsedMinutes: number | null;
  verified: boolean;
  verificationMethod: string | null;
  evidence: string | null;
};

export type GamingConfig = {
  id: number;
  userId: number;
  dailyLimitMinutes: number | null;
  weeklyLimitMinutes: number | null;
  sessionLimitMinutes: number | null;
  mandatoryBreakMinutes: number | null;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type GamingSession = {
  id: number;
  userId: number;
  appId: number | null;
  startedAt: string;
  endedAt: string | null;
  minutes: number | null;
  breakReminders: number;
  createdAt: string;
};

export type GamingStatus = {
  enabled: boolean;
  config: GamingConfig | null;
  todayGamingMinutes: number;
  weekGamingMinutes: number;
  dailyLimitReached: boolean;
  weeklyLimitReached: boolean;
  sessionLimitReached: boolean;
  breakDue: boolean;
  activeSession: GamingSession | null;
  restricted: boolean;
};

export type Notification = {
  id: number;
  userId: number;
  type: string;
  title: string;
  body: string;
  scheduledFor: string;
  read: boolean;
  sent: boolean;
  createdAt: string;
};

export type AuditLog = {
  id: number;
  userId: number;
  action: string;
  details: string | null;
  ipAddress: string | null;
  createdAt: string;
};

export type CoachAnalysis = {
  summary: string;
  suggestions: string[];
  focusScore: number;
  riskLevel: "low" | "medium" | "high";
};

export type CoachReport = {
  period: string;
  date: string;
  totalScreenTime: number;
  socialTime: number;
  gamingTime: number;
  productiveTime: number;
  totalGamingMinutes: number;
  tasksCompleted: number;
  tasksTotal: number;
  remainingAllowance: number;
  usageRecords: number;
  verifiedSessions: number;
};

// Zod schemas for request validation (mirrors server)
export const registerSchema = z.object({
  username: z.string().min(3),
  email: z.string().email().optional(),
  password: z.string().min(8),
});

export const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

export const upsertUserApplicationSchema = z.object({
  appId: z.coerce.number(),
  dailyLimitMinutes: z.coerce.number().int().nonnegative().optional(),
  allowedStart: z.string().optional().nullable(),
  allowedEnd: z.string().optional().nullable(),
  isRestricted: z.boolean().optional(),
});

export const createActivitySchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  startTime: z.string().optional(),
  durationMinutes: z.coerce.number().int().positive(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  verificationMethod: z
    .enum(["timed", "confirmation", "quiz", "summary", "image"])
    .optional(),
  isActive: z.boolean().optional(),
});

export const endActivitySessionSchema = z.object({
  elapsedMinutes: z.coerce.number().int().nonnegative(),
});

export const verifyActivitySessionSchema = z.object({
  method: z.enum(["timed", "confirmation", "quiz", "summary", "image"]),
  evidence: z.string().optional(),
});

export const upsertGamingConfigSchema = z.object({
  dailyLimitMinutes: z.coerce.number().int().nonnegative().optional(),
  weeklyLimitMinutes: z.coerce.number().int().nonnegative().optional(),
  sessionLimitMinutes: z.coerce.number().int().nonnegative().optional(),
  mandatoryBreakMinutes: z.coerce.number().int().nonnegative().optional(),
  isEnabled: z.boolean().optional(),
});

export const createGamingSessionSchema = z.object({
  appId: z.coerce.number().optional(),
});

export const endGamingSessionSchema = z.object({
  minutes: z.coerce.number().int().nonnegative(),
  breakReminders: z.coerce.number().int().nonnegative().default(0),
});

export const createNotificationSchema = z.object({
  type: z.enum([
    "limit_warning",
    "limit_reached",
    "activity_reminder",
    "task_completed",
    "break_reminder",
    "restriction",
    "daily_summary",
    "weekly_summary",
  ]),
  title: z.string().min(1),
  body: z.string().min(1),
  scheduledFor: z.string().datetime(),
});

export const createEmergencyOverrideSchema = z.object({
  reason: z.string().min(1),
  expiresAt: z.string().datetime(),
});

export const upsertUserPauseSchema = z.object({
  isPaused: z.boolean(),
  expiresAt: z.string().optional(),
  reason: z.string().optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpsertUserApplicationInput = z.infer<typeof upsertUserApplicationSchema>;
export type CreateActivityInput = z.infer<typeof createActivitySchema>;
export type EndActivitySessionInput = z.infer<typeof endActivitySessionSchema>;
export type VerifyActivitySessionInput = z.infer<typeof verifyActivitySessionSchema>;
export type UpsertGamingConfigInput = z.infer<typeof upsertGamingConfigSchema>;
export type CreateGamingSessionInput = z.infer<typeof createGamingSessionSchema>;
export type EndGamingSessionInput = z.infer<typeof endGamingSessionSchema>;
export type CreateNotificationInput = z.infer<typeof createNotificationSchema>;
export type CreateEmergencyOverrideInput = z.infer<typeof createEmergencyOverrideSchema>;
export type UpsertUserPauseInput = z.infer<typeof upsertUserPauseSchema>;

export type ApiError = {
  message: string;
  errors?: unknown;
};
