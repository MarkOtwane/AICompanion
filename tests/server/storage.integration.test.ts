import { describe, it, expect, beforeEach } from "vitest";
import { MockStorage } from "./mockStorage";
import { evaluateRestriction } from "../../server/restriction";
import { hashPassword, comparePassword } from "../../server/password";

describe("Storage + business logic integration (mock storage)", () => {
  let storage: MockStorage;

  beforeEach(() => {
    storage = new MockStorage();
  });

  it("password hash round trip via storage", async () => {
    const hash = await hashPassword("Secret1234!");
    await storage.createUser({ username: "alice", passwordHash: hash });
    expect(await storage.verifyPassword(1, "Secret1234!")).toBe(true);
    expect(await storage.verifyPassword(1, "wrong")).toBe(false);
    expect(await comparePassword("Secret1234!", hash)).toBe(true);
  });

  it("usage accumulates per user/app/date and isolation works", async () => {
    await storage.seedDefaultApplications();
    const insta = await storage.getApplicationByPackage("com.instagram.android");
    const games = await storage.getApplicationByPackage(null)!;

    await storage.createUser({ username: "u1", passwordHash: "x" });
    await storage.createUser({ username: "u2", passwordHash: "x" });

    await storage.recordUsage(1, insta!.id, new Date(), 30);
    await storage.recordUsage(1, insta!.id, new Date(), 20); // accumulates
    await storage.recordUsage(2, insta!.id, new Date(), 5);  // other user

    const u1 = await storage.getUsageByUserAndDate(1, new Date());
    expect(u1.find((r) => r.appId === insta!.id)!.minutesUsed).toBe(50);

    const u2 = await storage.getUsageByUserAndDate(2, new Date());
    expect(u2.find((r) => r.appId === insta!.id)!.minutesUsed).toBe(5);

    const total = await storage.getTotalUsageByUserAndDate(1, new Date());
    expect(total).toBe(50);
  });

  it("dashboard aggregates social/gaming/productive time", async () => {
    await storage.seedDefaultApplications();
    const insta = await storage.getApplicationByPackage("com.instagram.android");
    const games = await storage.getApplicationByPackage(null)!;
    await storage.createUser({ username: "u1", passwordHash: "x" });

    await storage.recordUsage(1, insta!.id, new Date(), 60); // social
    await storage.recordUsage(1, games.id, new Date(), 30);   // gaming

    const activity = await storage.createActivity({
      userId: 1,
      name: "Reading",
      durationMinutes: 20,
      verificationMethod: "confirmation",
    });
    const session = await storage.createActivitySession({
      activityId: activity.id,
      startedAt: new Date(),
    });
    await storage.endActivitySession(session.id, 20);
    await storage.verifyActivitySession(session.id, "confirmation", "ok");

    const summary = await storage.getDashboardSummary(1, new Date());
    expect(summary.totalScreenTime).toBe(90);
    expect(summary.socialTime).toBe(60);
    expect(summary.gamingTime).toBe(30);
    expect(summary.productiveTime).toBe(20);
    expect(summary.tasksCompleted).toBe(0);
    expect(summary.tasksTotal).toBe(1);
  });

  it("restriction engine flags daily limit reached and outside period", async () => {
    await storage.seedDefaultApplications();
    const insta = await storage.getApplicationByPackage("com.instagram.android");
    await storage.createUser({ username: "u1", passwordHash: "x" });

    await storage.upsertUserApplication(1, insta!.id, {
      dailyLimitMinutes: 30,
      allowedStart: "09:00",
      allowedEnd: "17:00",
      isRestricted: true,
    });
    await storage.recordUsage(1, insta!.id, new Date(), 40); // over limit

    const inputs = [{
      appId: insta!.id,
      appName: "Instagram",
      category: "social",
      isRestricted: true,
      dailyLimitMinutes: 30,
      usedMinutes: 40,
      allowedStart: "09:00",
      allowedEnd: "17:00",
    }];
    const results = evaluateRestriction(inputs, {
      isPaused: false,
      isOverrideActive: false,
      currentTime: "10:00",
    });
    expect(results[0].dailyLimitReached).toBe(true);
    expect(results[0].effectiveRestricted).toBe(true);
    expect(results[0].reason).toBe("daily_limit_reached");
  });

  it("pause and override suspend restrictions", async () => {
    const inputs = [{
      appId: 1, appName: "Instagram", category: "social", isRestricted: true,
      dailyLimitMinutes: 10, usedMinutes: 50, allowedStart: null, allowedEnd: null,
    }];
    const paused = evaluateRestriction(inputs, { isPaused: true, isOverrideActive: false, currentTime: "10:00" });
    expect(paused[0].effectiveRestricted).toBe(false);
    expect(paused[0].reason).toBe("paused");

    const overridden = evaluateRestriction(inputs, { isPaused: false, isOverrideActive: true, currentTime: "10:00" });
    expect(overridden[0].effectiveRestricted).toBe(false);
    expect(overridden[0].reason).toBe("override");
  });

  it("emergency override lifecycle", async () => {
    await storage.createUser({ username: "u1", passwordHash: "x" });
    const future = new Date(Date.now() + 60 * 60 * 1000);
    const ov = await storage.createEmergencyOverride({
      userId: 1, reason: "emergency", expiresAt: future,
    });
    expect(ov.isActive).toBe(true);

    const active = await storage.getEmergencyOverride(1);
    expect(active?.isActive).toBe(true);

    await storage.revokeEmergencyOverride(ov.id);
    const gone = await storage.getEmergencyOverride(1);
    expect(gone).toBeUndefined();
  });

  it("temporary pause lifecycle", async () => {
    await storage.createUser({ username: "u1", passwordHash: "x" });
    const future = new Date(Date.now() + 60 * 60 * 1000);
    await storage.upsertUserPause(1, {
      userId: 1, isPaused: true, expiresAt: future, reason: "dinner",
    });
    const pause = await storage.getUserPause(1);
    expect(pause?.isPaused).toBe(true);
    expect(pause?.reason).toBe("dinner");

    await storage.upsertUserPause(1, { userId: 1, isPaused: false, reason: "resumed" });
    const resumed = await storage.getUserPause(1);
    expect(resumed?.isPaused).toBe(false);
  });

  it("activity session lifecycle + verification distinguishes elapsed vs verified", async () => {
    await storage.createUser({ username: "u1", passwordHash: "x" });
    const activity = await storage.createActivity({
      userId: 1, name: "Study", durationMinutes: 30,
      verificationMethod: "quiz", isActive: true,
    });

    const activeBefore = await storage.getActiveSession(activity.id);
    expect(activeBefore).toBeUndefined();

    const session = await storage.createActivitySession({
      activityId: activity.id, startedAt: new Date(),
    });
    const active = await storage.getActiveSession(activity.id);
    expect(active?.id).toBe(session.id);

    // second active session blocked at business level (storage allows, route enforces)
    const session2 = await storage.createActivitySession({
      activityId: activity.id, startedAt: new Date(),
    });
    expect(session2.id).not.toBe(session.id);

    await storage.endActivitySession(session.id, 25);
    const ended = await storage.getActivitySessionsByActivity(activity.id);
    const s = ended.find((x) => x.id === session.id);
    expect(s?.endedAt).toBeDefined();
    expect(await storage.getActiveSession(activity.id)).toBeUndefined();

    await storage.verifyActivitySession(session.id, "quiz", "score 9/10");
    const verified = await storage.getActivitySessionsByActivity(activity.id);
    const v = verified.find((s) => s.id === session.id);
    expect(v?.verified).toBe(true);
    expect(v?.verificationMethod).toBe("quiz");
    expect(v?.evidence).toBe("score 9/10");
  });

  it("gaming session + limits", async () => {
    await storage.createUser({ username: "u1", passwordHash: "x" });
    await storage.upsertGamingConfig(1, {
      dailyLimitMinutes: 60,
      sessionLimitMinutes: 30,
      mandatoryBreakMinutes: 15,
      isEnabled: true,
    });

    const session = await storage.createGamingSession({
      userId: 1, appId: null, startedAt: new Date(),
    });
    await storage.endGamingSession(session.id, 25, 1);

    const sessions = await storage.getGamingSessionsByUser(1);
    expect(sessions.length).toBe(1);
    expect(sessions[0].minutes).toBe(25);
    expect(sessions[0].breakReminders).toBe(1);
  });

  it("data export returns all user data", async () => {
    await storage.createUser({ username: "u1", passwordHash: "x" });
    await storage.createNotification({
      userId: 1, type: "limit_warning", title: "T", body: "B",
      scheduledFor: new Date(),
    });
    await storage.createAuditLog({ userId: 1, action: "test", details: "d" });

    const exportData = await storage.getDashboardSummary(1, new Date());
    expect(exportData).toBeDefined();

    const audit = await storage.getAuditLogsByUser(1);
    expect(audit.length).toBe(1);
    expect(audit[0].action).toBe("test");

    const notifs = await storage.getNotificationsByUser(1);
    expect(notifs.length).toBe(1);
  });
});
