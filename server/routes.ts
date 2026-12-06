import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import passport from "passport";
import { z } from "zod";
import crypto from "crypto";
import rateLimit from "express-rate-limit";
import { storage as defaultStorage } from "./storage";
import { requireAuth } from "./auth";
import { hashPassword } from "./password";
import { evaluateRestriction } from "./restriction";
import { openAIRequestSchema } from "@shared/schema";
import { chatGptCompletion } from "./openai";
import { loginSchema, registerSchema, type User } from "@shared/schema";

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests, please try again later." },
});

const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many authentication attempts, please try again later." },
});

function isSameDate(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function isUser(obj: unknown): obj is User {
  return (
    obj !== null &&
    typeof obj === "object" &&
    "id" in obj &&
    "username" in obj
  );
}

function sanitizeUser(user: User) {
  const { passwordHash, passwordResetToken, ...rest } = user;
  return rest;
}

export async function registerRoutes(app: Express, storage_ = defaultStorage): Promise<Server> {
  // Rate limiting is disabled in the test environment so route-level
  // integration tests are not throttled by the shared in-memory store.
  if (process.env.NODE_ENV !== "test") {
    app.use(apiLimiter);
    app.use("/api/auth", authLimiter);
  }

  // --- Authentication ---

  app.post("/api/auth/register", async (req, res) => {
    try {
      const parse = registerSchema.safeParse(req.body);
      if (!parse.success) {
        return res.status(400).json({
          message: "Invalid registration data",
          errors: parse.error.errors,
        });
      }

      const { username, email, password } = parse.data;

      const existing = await storage_.getUserByUsername(username);
      if (existing) {
        return res.status(409).json({ message: "Username already taken" });
      }

      if (email) {
        const existingEmail = await storage_.getUserByEmail(email);
        if (existingEmail) {
          return res.status(409).json({ message: "Email already in use" });
        }
      }

      const passwordHash = await hashPassword(password);
      const user = await storage_.createUser({
        username,
        email,
        passwordHash,
      });

      req.login(user as any, (err: Error | null) => {
        if (err) {
          return res.status(500).json({ message: "Login failed" });
        }
        return res.status(201).json({ user: sanitizeUser(user) });
      });
    } catch (error) {
      console.error("Error in /api/auth/register:", error);
      return res.status(500).json({
        message:
          error instanceof Error ? error.message : "Registration failed",
      });
    }
  });

  app.post("/api/auth/login", (req, res, next) => {
    const parse = loginSchema.safeParse(req.body);
    if (!parse.success) {
      return res.status(400).json({
        message: "Invalid login data",
        errors: parse.error.errors,
      });
    }

    passport.authenticate(
      "local",
      (err: Error | null, user: any, info: any) => {
        if (err) {
          return res.status(500).json({ message: "Authentication error" });
        }
        if (!user) {
          return res
            .status(401)
            .json({ message: info?.message || "Invalid credentials" });
        }
        console.log("[LOGIN] Before req.login, sessionID:", req.sessionID, "session:", req.session);
        req.login(user, (loginErr: Error | null) => {
          console.log("[LOGIN] After req.login, sessionID:", req.sessionID, "session:", req.session);
          if (loginErr) {
            return res.status(500).json({ message: "Login failed" });
          }
          return res.status(200).json({ user: sanitizeUser(user) });
        });
      }
    )(req, res, next);
  });

  app.post("/api/auth/logout", (req, res) => {
    req.logout((err) => {
      if (err) {
        return res.status(500).json({ message: "Logout failed" });
      }
      res.clearCookie("connect.sid");
      return res.status(200).json({ message: "Logged out" });
    });
  });

  app.get("/api/auth/me", requireAuth, (req: any, res) => {
    console.log("[ME] req.user:", req.user?.username, "isAuthenticated:", req.isAuthenticated());
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    return res.status(200).json({ user: sanitizeUser(req.user) });
  });

  // --- Password reset request ---
  app.post("/api/auth/password-reset/request", async (req, res) => {
    // Always respond success to prevent user enumeration
    const parsed = z
      .object({ username: z.string().min(1) })
      .safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(200)
        .json({ message: "If the account exists, a reset link has been sent" });
    }

    const user = await storage_.getUserByUsername(parsed.data.username);
    if (user) {
      const token = crypto.randomBytes(32).toString("hex");
      const expires = new Date(Date.now() + 1000 * 60 * 60); // 1 hour
      await storage_.setResetToken(user.id, token, expires);

      if (process.env.NODE_ENV !== "production") {
        return res.status(200).json({
          message: "Reset token generated",
          resetToken: token,
        });
      }
    }

    return res.status(200).json({
      message: "If the account exists, a reset link has been sent",
    });
  });

  // --- Password reset confirm ---
  app.post("/api/auth/password-reset/confirm", async (req, res) => {
    try {
      const { token, password } = z
        .object({ token: z.string().min(1), password: z.string().min(8) })
        .parse(req.body);

      const user = await storage_.getUserByResetToken(token);
      if (!user) {
        return res
          .status(400)
          .json({ message: "Invalid or expired reset token" });
      }

      const passwordHash = await hashPassword(password);
      await storage_.updateUser(user.id, { passwordHash });
      await storage_.clearResetToken(user.id);

      return res.status(200).json({ message: "Password reset successful" });
    } catch (error) {
      return res.status(400).json({
        message:
          error instanceof Error ? error.message : "Password reset failed",
      });
    }
  });

  // --- App management ---
  app.get("/api/applications", requireAuth, async (req, res) => {
    await storage_.seedDefaultApplications();
    const apps = await storage_.getApplications();
    return res.status(200).json({ applications: apps });
  });

  app.get("/api/user/applications", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const apps = await storage_.getUserApplications(req.user.id);
    return res.status(200).json({ userApplications: apps });
  });

  app.post("/api/user/applications", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const { appId, dailyLimitMinutes, allowedStart, allowedEnd, isRestricted } =
      z
        .object({
          appId: z.coerce.number(),
          dailyLimitMinutes: z.coerce.number().int().nonnegative().optional(),
          allowedStart: z.string().optional().nullable(),
          allowedEnd: z.string().optional().nullable(),
          isRestricted: z.boolean().optional(),
        })
        .parse(req.body);

    const ua = await storage_.upsertUserApplication(req.user.id, appId, {
      dailyLimitMinutes,
      allowedStart,
      allowedEnd,
      isRestricted,
    });
    return res.status(200).json({ userApplication: ua });
  });

  app.delete(
    "/api/user/applications/:appId",
    requireAuth,
    async (req: any, res) => {
      if (!req.user || !isUser(req.user)) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      const appId = Number(req.params.appId);
      await storage_.deleteUserApplication(req.user.id, appId);
      return res.status(200).json({ message: "Removed" });
    }
  );

  // --- Usage monitoring ---
  app.post("/api/usage", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const { appId, date, minutes } = z
      .object({
        appId: z.coerce.number(),
        date: z.string().optional(),
        minutes: z.coerce.number().int().nonnegative(),
      })
      .parse(req.body);

    const usageDate = date ? new Date(date) : new Date();
    const record = await storage_.recordUsage(
      req.user.id,
      appId,
      usageDate,
      minutes
    );
    return res.status(200).json({ usage: record });
  });

  app.get("/api/usage/today", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const usage = await storage_.getUsageByUserAndDate(req.user.id, new Date());
    return res.status(200).json({ usage });
  });

  app.get("/api/usage/range", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const { start, end } = z
      .object({ start: z.string(), end: z.string() })
      .parse(req.query);
    const usage = await storage_.getUsageByUserAndRange(
      req.user.id,
      new Date(start),
      new Date(end)
    );
    return res.status(200).json({ usage });
  });

  // --- Dashboard ---
  app.get("/api/dashboard/summary", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const { date } = z
      .object({ date: z.string().optional() })
      .parse(req.query);
    const summary = await storage_.getDashboardSummary(
      req.user.id,
      date ? new Date(date) : new Date()
    );
    return res.status(200).json(summary);
  });

  // --- Restriction engine ---
  app.get("/api/restriction/status", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const userId = req.user.id;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

    const [pause, override] = await Promise.all([
      storage_.getUserPause(userId),
      storage_.getEmergencyOverride(userId),
    ]);

    const isPaused = !!pause?.isPaused && (!!pause.expiresAt ? new Date(pause.expiresAt) > now : true);
    const isOverrideActive = !!override;

    const userApps = await storage_.getUserApplications(userId);
    const usage = await storage_.getUsageByUserAndDate(userId, today);
    const usageByApp = new Map(usage.map((u) => [u.appId, u.minutesUsed]));

    const apps = await storage_.getApplications();
    const appMap = new Map(apps.map((a) => [a.id, a]));

    const inputs = userApps.map((ua) => {
      const app = appMap.get(ua.appId);
      return {
        appId: ua.appId,
        appName: app?.name || "Unknown",
        category: app?.category || "other",
        isRestricted: ua.isRestricted,
        dailyLimitMinutes: ua.dailyLimitMinutes,
        usedMinutes: usageByApp.get(ua.appId) || 0,
        allowedStart: ua.allowedStart,
        allowedEnd: ua.allowedEnd,
      };
    });

    const restrictions = evaluateRestriction(inputs, {
      isPaused,
      isOverrideActive,
      currentTime,
    });

    // --- Gaming limit enforcement ---
    const gamingConfig = await storage_.getGamingConfig(userId);
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - today.getDay());
    const gamingSessions = await storage_.getGamingSessionsByUser(
      userId,
      weekStart,
      today
    );
    const todayGaming = gamingSessions.filter(
      (s) => isSameDate(s.startedAt, today)
    );
    const todayGamingMinutes = todayGaming.reduce(
      (acc, s) => acc + s.minutes,
      0
    );
    const weekGamingMinutes = gamingSessions.reduce(
      (acc, s) => acc + s.minutes,
      0
    );
    const activeGaming = await storage_.getActiveGamingSession(userId);
    const sessionLimitReached =
      gamingConfig?.sessionLimitMinutes != null &&
      activeGaming &&
      Date.now() - activeGaming.startedAt.getTime() >=
        gamingConfig.sessionLimitMinutes * 60 * 1000;
    const dailyLimitReached =
      gamingConfig?.dailyLimitMinutes != null &&
      todayGamingMinutes >= gamingConfig.dailyLimitMinutes;
    const weeklyLimitReached =
      gamingConfig?.weeklyLimitMinutes != null &&
      weekGamingMinutes >= gamingConfig.weeklyLimitMinutes;
    const breakDue =
      gamingConfig?.mandatoryBreakMinutes != null &&
      activeGaming &&
      Date.now() - activeGaming.startedAt.getTime() >=
        gamingConfig.mandatoryBreakMinutes * 60 * 1000;

    return res.status(200).json({
      isPaused,
      isOverrideActive,
      override,
      pause,
      restrictions,
      gaming: {
        enabled: !!gamingConfig?.isEnabled,
        config: gamingConfig,
        todayGamingMinutes,
        weekGamingMinutes,
        dailyLimitReached,
        weeklyLimitReached,
        sessionLimitReached,
        breakDue,
        activeSession: activeGaming,
        restricted:
          !!gamingConfig?.isEnabled &&
          !isPaused &&
          !isOverrideActive &&
          (dailyLimitReached || weeklyLimitReached || sessionLimitReached),
      },
    });
  });

  app.post("/api/restriction/override", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const { reason, expiresAt } = z
      .object({
        reason: z.string().min(1),
        expiresAt: z.string().datetime(),
      })
      .parse(req.body);

    const override = await storage_.createEmergencyOverride({
      userId: req.user.id,
      reason,
      expiresAt: new Date(expiresAt),
    });

    await storage_.createAuditLog({
      userId: req.user.id,
      action: "emergency_override",
      details: `Reason: ${reason}. Expires: ${expiresAt}`,
      ipAddress: req.ip,
    });

    return res.status(200).json({ override });
  });

  app.post("/api/restriction/override/revoke", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const active = await storage_.getEmergencyOverride(req.user.id);
    if (active) {
      await storage_.revokeEmergencyOverride(active.id);
    }
    return res.status(200).json({ message: "Override revoked" });
  });

  app.get("/api/restriction/override", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const override = await storage_.getEmergencyOverride(req.user.id);
    return res.status(200).json({ override });
  });

  // --- Pause ---
  app.post("/api/pause", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const { isPaused, expiresAt, reason } = z
      .object({
        isPaused: z.boolean(),
        expiresAt: z.string().optional(),
        reason: z.string().optional(),
      })
      .parse(req.body);

    await storage_.upsertUserPause(req.user.id, {
      userId: req.user.id,
      isPaused,
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
      reason,
    });

    await storage_.createAuditLog({
      userId: req.user.id,
      action: isPaused ? "pause" : "resume",
      details: reason || "",
      ipAddress: req.ip,
    });

    return res.status(200).json({ message: isPaused ? "Paused" : "Resumed" });
  });

  app.get("/api/pause", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const pause = await storage_.getUserPause(req.user.id);
    return res.status(200).json({ pause });
  });

  // --- Activities / tasks ---
  app.get("/api/activities", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const activities = await storage_.getActivities(req.user.id);
    return res.status(200).json({ activities });
  });

  app.post("/api/activities", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const data = z
      .object({
        name: z.string().min(1),
        description: z.string().optional(),
        startTime: z.string().optional(),
        durationMinutes: z.coerce.number().int().positive(),
        priority: z.enum(["low", "medium", "high"]).optional(),
        verificationMethod: z
          .enum(["timed", "confirmation", "quiz", "summary", "image"])
          .optional(),
        isActive: z.boolean().optional(),
      })
      .parse(req.body);

    const activity = await storage_.createActivity({
      userId: req.user.id,
      ...data,
    });
    return res.status(201).json({ activity });
  });

  app.put("/api/activities/:id", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const id = Number(req.params.id);
    const activity = await storage_.getActivityById(id);
    if (!activity || activity.userId !== req.user.id) {
      return res.status(404).json({ message: "Activity not found" });
    }
    const data = z
      .object({
        name: z.string().optional(),
        description: z.string().optional(),
        startTime: z.string().optional(),
        durationMinutes: z.coerce.number().int().positive().optional(),
        priority: z.enum(["low", "medium", "high"]).optional(),
        verificationMethod: z
          .enum(["timed", "confirmation", "quiz", "summary", "image"])
          .optional(),
        isCompleted: z.boolean().optional(),
        isActive: z.boolean().optional(),
      })
      .parse(req.body);
    const updated = await storage_.updateActivity(id, data);
    return res.status(200).json({ activity: updated });
  });

  app.delete("/api/activities/:id", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const id = Number(req.params.id);
    const activity = await storage_.getActivityById(id);
    if (!activity || activity.userId !== req.user.id) {
      return res.status(404).json({ message: "Activity not found" });
    }
    await storage_.deleteActivity(id);
    return res.status(200).json({ message: "Deleted" });
  });

  // --- Activity sessions ---
  app.post("/api/activities/:id/sessions", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const activityId = Number(req.params.id);
    const activity = await storage_.getActivityById(activityId);
    if (!activity || activity.userId !== req.user.id) {
      return res.status(404).json({ message: "Activity not found" });
    }

    // Only one active session per activity at a time
    const active = await storage_.getActiveSession(activityId);
    if (active) {
      return res.status(409).json({ message: "Session already in progress" });
    }

    const session = await storage_.createActivitySession({
      activityId,
      startedAt: new Date(),
    });
    return res.status(201).json({ session });
  });

  app.post(
    "/api/activities/sessions/:sessionId/end",
    requireAuth,
    async (req: any, res) => {
      if (!req.user || !isUser(req.user)) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      const sessionId = Number(req.params.sessionId);
      const { elapsedMinutes } = z
        .object({ elapsedMinutes: z.coerce.number().int().nonnegative() })
        .parse(req.body);

      const session = await storage_.endActivitySession(sessionId, elapsedMinutes);
      if (!session) {
        return res.status(404).json({ message: "Session not found" });
      }
      const activity = await storage_.getActivityById(session.activityId);
      if (!activity || activity.userId !== req.user.id) {
        return res.status(404).json({ message: "Not authorized" });
      }
      return res.status(200).json({ session });
    }
  );

  app.post(
    "/api/activities/sessions/:sessionId/verify",
    requireAuth,
    async (req: any, res) => {
      if (!req.user || !isUser(req.user)) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      const sessionId = Number(req.params.sessionId);
      const { method, evidence } = z
        .object({
          method: z.enum(["timed", "confirmation", "quiz", "summary", "image"]),
          evidence: z.string().optional(),
        })
        .parse(req.body);

      const allSessions = await storage_.getActivitySessionsByUser(req.user.id);
      const found = allSessions.find((s) => s.id === sessionId);
      if (!found) {
        return res.status(404).json({ message: "Session not found" });
      }
      const activity = await storage_.getActivityById(found.activityId);
      if (!activity || activity.userId !== req.user.id) {
        return res.status(403).json({ message: "Not authorized" });
      }

      const updated = await storage_.verifyActivitySession(
        sessionId,
        method,
        evidence
      );
      return res.status(200).json({ session: updated });
    }
  );

  app.get("/api/activities/sessions", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const { start, end } = z
      .object({ start: z.string().optional(), end: z.string().optional() })
      .parse(req.query);
    const sessions = await storage_.getActivitySessionsByUser(
      req.user.id,
      start ? new Date(start) : undefined,
      end ? new Date(end) : undefined
    );
    return res.status(200).json({ sessions });
  });

  // --- Gaming management ---
  app.get("/api/gaming/config", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const config = await storage_.getGamingConfig(req.user.id);
    return res.status(200).json({ config });
  });

  app.post("/api/gaming/config", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const data = z
      .object({
        dailyLimitMinutes: z.coerce.number().int().nonnegative().optional(),
        weeklyLimitMinutes: z.coerce.number().int().nonnegative().optional(),
        sessionLimitMinutes: z.coerce.number().int().nonnegative().optional(),
        mandatoryBreakMinutes: z.coerce.number().int().nonnegative().optional(),
        isEnabled: z.boolean().optional(),
      })
      .parse(req.body);

    const config = await storage_.upsertGamingConfig(req.user.id, data);
    return res.status(200).json({ config });
  });

  app.post("/api/gaming/sessions", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const { appId } = z.object({ appId: z.coerce.number().optional() }).parse(
      req.body
    );

    const active = await storage_.getActiveGamingSession(req.user.id);
    if (active) {
      return res.status(409).json({ message: "Gaming session already in progress" });
    }

    const session = await storage_.createGamingSession({
      userId: req.user.id,
      appId: appId ?? null,
      startedAt: new Date(),
    });
    return res.status(201).json({ session });
  });

  app.post("/api/gaming/sessions/:sessionId/end", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const sessionId = Number(req.params.sessionId);
    const { minutes, breakReminders } = z
      .object({
        minutes: z.coerce.number().int().nonnegative(),
        breakReminders: z.coerce.number().int().nonnegative().default(0),
      })
      .parse(req.body);

    const session = await storage_.endGamingSession(
      sessionId,
      minutes,
      breakReminders
    );
    if (!session) {
      return res.status(404).json({ message: "Session not found" });
    }
    if (session.userId !== req.user.id) {
      return res.status(403).json({ message: "Not authorized" });
    }
    return res.status(200).json({ session });
  });

  app.get("/api/gaming/sessions", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const { start, end } = z
      .object({ start: z.string().optional(), end: z.string().optional() })
      .parse(req.query);
    const sessions = await storage_.getGamingSessionsByUser(
      req.user.id,
      start ? new Date(start) : undefined,
      end ? new Date(end) : undefined
    );
    return res.status(200).json({ sessions });
  });

  // --- AI productivity coach ---
  app.post("/api/ai/coach/analyze", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const { analyzeUsage } = await import("./coach");

    const today = new Date();
    const summary = await storage_.getDashboardSummary(req.user.id, today);

    const userApps = await storage_.getUserApplications(req.user.id);
    const usage = await storage_.getUsageByUserAndDate(req.user.id, today);
    const usageByApp = new Map(usage.map((u) => [u.appId, u.minutesUsed]));
    const apps = await storage_.getApplications();
    const appMap = new Map(apps.map((a) => [a.id, a]));

    const appUsage: Array<{
      appName: string;
      category: string;
      usedMinutes: number;
      dailyLimitMinutes: number | null;
      dailyLimitReached: boolean;
    }> = userApps.map((ua) => {
      const app = appMap.get(ua.appId);
      const used = usageByApp.get(ua.appId) || 0;
      const dailyLimitReached =
        ua.dailyLimitMinutes != null && used >= ua.dailyLimitMinutes;
      return {
        appName: app?.name || "Unknown",
        category: app?.category || "other",
        usedMinutes: used,
        dailyLimitMinutes: ua.dailyLimitMinutes ?? null,
        dailyLimitReached,
      };
    });

    const userActivities = await storage_.getActivities(req.user.id);
    const gamingConfig = await storage_.getGamingConfig(req.user.id);

    const analysis = await analyzeUsage(
      summary,
      appUsage,
      userActivities.length,
      !!gamingConfig?.isEnabled
    );

    return res.status(200).json({ analysis });
  });

  app.get("/api/ai/coach/report", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const { period = "daily" } = z.object({ period: z.string().optional() }).parse(req.query);
    const today = new Date();
    const summary = await storage_.getDashboardSummary(req.user.id, today);

    const start = period === "weekly" ? new Date(Date.now() - 6 * 24 * 60 * 60 * 1000) : today;
    const usage = await storage_.getUsageByUserAndRange(req.user.id, start, today);
    const sessions = await storage_.getActivitySessionsByUser(req.user.id, start, today);
    const gaming = await storage_.getGamingSessionsByUser(req.user.id, start, today);

    const totalGamingMinutes = gaming.reduce((acc, s) => acc + s.minutes, 0);
    const verifiedSessions = sessions.filter((s) => s.verified);
    const totalProductiveMinutes = verifiedSessions.reduce(
      (acc, s) => acc + s.elapsedMinutes,
      0
    );

    return res.status(200).json({
      period,
      date: today,
      totalScreenTime: summary.totalScreenTime,
      socialTime: summary.socialTime,
      gamingTime: summary.gamingTime,
      productiveTime: totalProductiveMinutes,
      totalGamingMinutes,
      tasksCompleted: summary.tasksCompleted,
      tasksTotal: summary.tasksTotal,
      remainingAllowance: summary.remainingAllowance,
      usageRecords: usage.length,
      verifiedSessions: verifiedSessions.length,
    });
  });

  // --- Notifications ---
  app.get("/api/notifications", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const { unread } = z.object({ unread: z.coerce.boolean().optional() }).parse(req.query);
    const notifications = await storage_.getNotificationsByUser(req.user.id, unread === true);
    return res.status(200).json({ notifications });
  });

  app.post("/api/notifications", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const data = z
      .object({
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
      })
      .parse(req.body);

    const notification = await storage_.createNotification({
      userId: req.user.id,
      ...data,
      scheduledFor: new Date(data.scheduledFor),
    });
    return res.status(201).json({ notification });
  });

  app.put("/api/notifications/:id/read", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const id = Number(req.params.id);
    await storage_.markNotificationRead(id);
    return res.status(200).json({ message: "Marked read" });
  });

  // Internal: list unsent notifications (for a background notification worker)
  app.get("/api/notifications/unsent", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const notifications = await storage_.getUnsentNotifications();
    return res.status(200).json({ notifications });
  });

  app.put("/api/notifications/:id/sent", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const id = Number(req.params.id);
    await storage_.markNotificationSent(id);
    return res.status(200).json({ message: "Marked sent" });
  });

  // --- Data export ---
  app.get("/api/export", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const userId = req.user.id;
    const [user, settings, apps, usage, activities, sessions, gaming, gamingSessions, notifications, audit] =
      await Promise.all([
        storage_.getUser(userId).then((u) => (u ? sanitizeUser(u) : null)),
        storage_.getUserSettings(userId),
        storage_.getUserApplications(userId),
        storage_.getUsageByUserAndRange(userId, new Date(Date.now() - 90 * 24 * 60 * 60 * 1000), new Date()),
        storage_.getActivities(userId),
        storage_.getActivitySessionsByUser(userId),
        storage_.getGamingConfig(userId),
        storage_.getGamingSessionsByUser(userId),
        storage_.getNotificationsByUser(userId),
        storage_.getAuditLogsByUser(userId, 200),
      ]);

    await storage_.createAuditLog({
      userId,
      action: "data_export",
      details: "User requested full data export",
      ipAddress: req.ip,
    });

    return res.status(200).json({
      exportedAt: new Date(),
      user,
      settings,
      applications: apps,
      usage: usage,
      activities,
      sessions,
      gamingConfig: gaming,
      gamingSessions,
      notifications,
      auditLogs: audit,
    });
  });

  // --- Account deletion ---
  app.delete("/api/account", requireAuth, async (req: any, res) => {
    if (!req.user || !isUser(req.user)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    await storage_.createAuditLog({
      userId: req.user.id,
      action: "account_deletion",
      details: "Account deleted by user",
      ipAddress: req.ip,
    });
    await storage_.deleteUser(req.user.id);
    res.clearCookie("connect.sid");
    return res.status(200).json({ message: "Account deleted" });
  });

  // --- Chat endpoint (existing) ---
  app.post("/api/chat", async (req: Request, res: Response) => {
    try {
      const result = openAIRequestSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({
          message: "Invalid request",
          errors: result.error.errors,
        });
      }

      const { message, username } = result.data;
      const aiResponse = await chatGptCompletion(message);

      return res.status(200).json({
        message: {
          id: Date.now().toString(),
          content: aiResponse,
          role: "assistant",
          timestamp: new Date(),
        },
      });
    } catch (error) {
      console.error("Error in /api/chat endpoint:", error);
      return res.status(500).json({
        message:
          error instanceof Error ? error.message : "An unexpected error occurred",
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
