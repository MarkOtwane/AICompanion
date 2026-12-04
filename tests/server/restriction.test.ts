import { describe, it, expect } from "vitest";
import { evaluateRestriction } from "../../server/restriction";

describe("evaluateRestriction", () => {
  const now = "14:30";

  it("returns effectiveRestricted false when no limits and not restricted", () => {
    const results = evaluateRestriction(
      [
        {
          appId: 1,
          appName: "Instagram",
          category: "social",
          isRestricted: true,
          dailyLimitMinutes: null,
          usedMinutes: 0,
          allowedStart: null,
          allowedEnd: null,
        },
      ],
      { isPaused: false, isOverrideActive: false, currentTime: now }
    );
    expect(results[0].effectiveRestricted).toBe(false);
    expect(results[0].reason).toBe("none");
  });

  it("marks daily_limit_reached when usage exceeds limit", () => {
    const results = evaluateRestriction(
      [
        {
          appId: 1,
          appName: "TikTok",
          category: "entertainment",
          isRestricted: true,
          dailyLimitMinutes: 60,
          usedMinutes: 90,
          allowedStart: null,
          allowedEnd: null,
        },
      ],
      { isPaused: false, isOverrideActive: false, currentTime: now }
    );
    expect(results[0].dailyLimitReached).toBe(true);
    expect(results[0].effectiveRestricted).toBe(true);
    expect(results[0].reason).toBe("daily_limit_reached");
  });

  it("marks outside_allowed_period when current time is outside allowed window", () => {
    const results = evaluateRestriction(
      [
        {
          appId: 1,
          appName: "Instagram",
          category: "social",
          isRestricted: true,
          dailyLimitMinutes: null,
          usedMinutes: 5,
          allowedStart: "09:00",
          allowedEnd: "10:00",
        },
      ],
      { isPaused: false, isOverrideActive: false, currentTime: now }
    );
    expect(results[0].outsideAllowedPeriod).toBe(true);
    expect(results[0].effectiveRestricted).toBe(true);
    expect(results[0].reason).toBe("outside_allowed_period");
  });

  it("pause overrides restriction (effectiveRestricted false)", () => {
    const results = evaluateRestriction(
      [
        {
          appId: 1,
          appName: "YouTube",
          category: "entertainment",
          isRestricted: true,
          dailyLimitMinutes: 10,
          usedMinutes: 50,
          allowedStart: null,
          allowedEnd: null,
        },
      ],
      { isPaused: true, isOverrideActive: false, currentTime: now }
    );
    expect(results[0].effectiveRestricted).toBe(false);
    expect(results[0].reason).toBe("paused");
  });

  it("emergency override overrides restriction", () => {
    const results = evaluateRestriction(
      [
        {
          appId: 1,
          appName: "Games",
          category: "gaming",
          isRestricted: true,
          dailyLimitMinutes: 30,
          usedMinutes: 120,
          allowedStart: null,
          allowedEnd: null,
        },
      ],
      { isPaused: false, isOverrideActive: true, currentTime: now }
    );
    expect(results[0].effectiveRestricted).toBe(false);
    expect(results[0].reason).toBe("override");
  });

  it("not restricted app is never effectiveRestricted", () => {
    const results = evaluateRestriction(
      [
        {
          appId: 1,
          appName: "Kindle",
          category: "productivity",
          isRestricted: false,
          dailyLimitMinutes: null,
          usedMinutes: 0,
          allowedStart: null,
          allowedEnd: null,
        },
      ],
      { isPaused: false, isOverrideActive: false, currentTime: now }
    );
    expect(results[0].effectiveRestricted).toBe(false);
  });
});
