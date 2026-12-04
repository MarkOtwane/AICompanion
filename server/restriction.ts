export interface RestrictionInput {
  appId: number;
  appName: string;
  category: string;
  isRestricted: boolean;
  dailyLimitMinutes: number | null;
  usedMinutes: number;
  allowedStart: string | null;
  allowedEnd: string | null;
}

export interface RestrictionContext {
  isPaused: boolean;
  isOverrideActive: boolean;
  currentTime: string; // "HH:MM"
}

export interface RestrictionResult {
  appId: number;
  appName: string;
  category: string;
  isRestricted: boolean;
  dailyLimitMinutes: number | null;
  usedMinutes: number;
  dailyLimitReached: boolean;
  allowedStart: string | null;
  allowedEnd: string | null;
  outsideAllowedPeriod: boolean;
  effectiveRestricted: boolean;
  reason: string;
}

/* Pure restriction-evaluation engine. No database or side effects. */
export function evaluateRestriction(
  inputs: RestrictionInput[],
  ctx: RestrictionContext
): RestrictionResult[] {
  const { isPaused, isOverrideActive, currentTime } = ctx;

  return inputs.map((input) => {
    const {
      appId,
      appName,
      category,
      isRestricted,
      dailyLimitMinutes,
      usedMinutes,
      allowedStart,
      allowedEnd,
    } = input;

    const dailyLimitReached =
      dailyLimitMinutes != null && usedMinutes >= dailyLimitMinutes;

    let outsideAllowedPeriod = false;
    if (allowedStart && allowedEnd) {
      outsideAllowedPeriod =
        currentTime < allowedStart || currentTime > allowedEnd;
    }

    const effectiveRestricted =
      isRestricted && !isPaused && !isOverrideActive && (dailyLimitReached || outsideAllowedPeriod);

    let reason = "none";
    if (isPaused) reason = "paused";
    else if (isOverrideActive) reason = "override";
    else if (dailyLimitReached) reason = "daily_limit_reached";
    else if (outsideAllowedPeriod) reason = "outside_allowed_period";

    return {
      appId,
      appName,
      category,
      isRestricted,
      dailyLimitMinutes,
      usedMinutes,
      dailyLimitReached,
      allowedStart,
      allowedEnd,
      outsideAllowedPeriod,
      effectiveRestricted,
      reason,
    };
  });
}

export function isTimeInRange(time: string, start: string, end: string): boolean {
  return time >= start && time <= end;
}
