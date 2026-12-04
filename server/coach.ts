import { chatGptCompletion } from "./openai";

export interface UsageSummary {
  totalScreenTime: number;
  socialTime: number;
  gamingTime: number;
  productiveTime: number;
  remainingAllowance: number;
  tasksCompleted: number;
  tasksTotal: number;
}

export interface AppUsage {
  appName: string;
  category: string;
  usedMinutes: number;
  dailyLimitMinutes: number | null;
  dailyLimitReached: boolean;
}

export interface CoachAnalysis {
  summary: string;
  insights: string[];
  recommendations: string[];
  encouragement: string;
  suggestedSchedule: Array<{
    time: string;
    activity: string;
    durationMinutes: number;
  }>;
  focusApps: string[];
}

const SYSTEM_PROMPT = `You are MediaBot, an encouraging AI digital-discipline coach. Your tone is warm, supportive, and non-judgmental. Never insult, shame, or criticize the user. Help users regain control over digital habits by analyzing usage and suggesting realistic, achievable schedules. Respect user autonomy. Keep responses concise and actionable.`;

/* Build a structured prompt asking the AI to return JSON. */
function buildAnalysisPrompt(
  summary: UsageSummary,
  apps: AppUsage[],
  activitiesCount: number,
  gamingEnabled: boolean
): string {
  const appLines = apps
    .map(
      (a) =>
        `- ${a.appName} (${a.category}): ${a.usedMinutes} min${
          a.dailyLimitMinutes != null
            ? `/ limit ${a.dailyLimitMinutes} min${a.dailyLimitReached ? " (LIMIT REACHED)" : ""}`
            : ""
        }`
    )
    .join("\n") || "- No app usage recorded yet.";

  return `Analyze this user's digital habits and provide coaching. Respond ONLY with valid JSON matching this schema:
{
  "summary": "one paragraph plain-language summary",
  "insights": ["short insight strings"],
  "recommendations": ["short actionable recommendations"],
  "encouragement": "one warm, encouraging sentence",
  "suggestedSchedule": [{"time":"HH:MM","activity":"activity name","durationMinutes": number}],
  "focusApps": ["apps the user should pay attention to"]
}

User data:
- Total screen time today: ${summary.totalScreenTime} min
- Social media: ${summary.socialTime} min
- Gaming: ${summary.gamingTime} min
- Productive/verified time: ${summary.productiveTime} min
- Remaining allowance: ${summary.remainingAllowance} min
- Tasks completed: ${summary.tasksCompleted}/${summary.tasksTotal}
- Active activities: ${activitiesCount}
- Gaming management enabled: ${gamingEnabled}

App usage today:
${appLines}

Be encouraging, not judgmental. Suggest realistic schedules, not unrealistic productivity expectations. Respect the user's autonomy and emergency access.`;
}

export async function analyzeUsage(
  summary: UsageSummary,
  apps: AppUsage[],
  activitiesCount: number,
  gamingEnabled: boolean
): Promise<CoachAnalysis> {
  const prompt = buildAnalysisPrompt(summary, apps, activitiesCount, gamingEnabled);
  let raw: string;
  try {
    raw = await chatGptCompletion(prompt);
  } catch (err) {
    return fallbackAnalysis(summary, apps);
  }

  // Try to parse JSON from the response
  try {
    const jsonStart = raw.indexOf("{");
    const jsonEnd = raw.lastIndexOf("}");
    if (jsonStart === -1 || jsonEnd === -1 || jsonEnd < jsonStart) {
      return fallbackAnalysis(summary, apps);
    }
    const parsed = JSON.parse(raw.slice(jsonStart, jsonEnd + 1));
    return {
      summary: String(parsed.summary || ""),
      insights: Array.isArray(parsed.insights) ? parsed.insights : [],
      recommendations: Array.isArray(parsed.recommendations)
        ? parsed.recommendations
        : [],
      encouragement: String(parsed.encouragement || "You're doing great."),
      suggestedSchedule: Array.isArray(parsed.suggestedSchedule)
        ? parsed.suggestedSchedule
        : [],
      focusApps: Array.isArray(parsed.focusApps) ? parsed.focusApps : [],
    };
  } catch {
    return fallbackAnalysis(summary, apps);
  }
}

function fallbackAnalysis(summary: UsageSummary, apps: AppUsage[]): CoachAnalysis {
  const overLimit = apps.filter((a) => a.dailyLimitReached);
  const insights: string[] = [];
  if (summary.totalScreenTime > 120) {
    insights.push("Your screen time today is above two hours.");
  } else if (summary.totalScreenTime > 0) {
    insights.push("You've recorded some screen time today.");
  } else {
    insights.push("No screen time recorded yet today.");
  }
  if (overLimit.length > 0) {
    insights.push(`You've reached limits for: ${overLimit.map((a) => a.appName).join(", ")}.`);
  }
  if (summary.productiveTime > 0) {
    insights.push(`You've logged ${summary.productiveTime} minutes of verified productive time.`);
  }
  if (summary.tasksCompleted > 0) {
    insights.push(`You completed ${summary.tasksCompleted} task(s).`);
  }

  const recommendations: string[] = [];
  if (overLimit.length > 0) {
    recommendations.push("Take a short break and consider a non-screen activity.");
  }
  if (summary.productiveTime === 0 && summary.tasksCompleted === 0) {
    recommendations.push("Try scheduling one short productive activity today.");
  }
  recommendations.push("Set a specific allowed period for social apps to avoid endless scrolling.");

  return {
    summary:
      "Here is a quick look at your digital habits today. Remember, progress is about small, consistent steps.",
    insights,
    recommendations,
    encouragement: "You're taking positive steps by reviewing your habits—keep it up.",
    suggestedSchedule: [],
    focusApps: overLimit.map((a) => a.appName),
  };
}
