import { vi, afterEach } from "vitest";

// In-memory session store backing connect-pg-simple so login sessions persist
// across requests in tests without a real PostgreSQL database.
const sessions = new Map<string, string>();

function getSessionId(sql: string, params?: any[]): string | null {
  const match = String(sql).match(/\$(\d+)/);
  if (!match) return null;
  const paramIndex = parseInt(match[1], 10) - 1;
  return params?.[paramIndex] ?? null;
}

const fakePool = {
  query: vi.fn(async (sql: string, params?: any[]) => {
    const s = String(sql).trimStart().toUpperCase();
    const sid = getSessionId(sql, params);
    console.log(`[SESSION STORE] ${s.split(' ')[0]} sid=${sid} sessions=${sessions.size}`);

    if (s.startsWith("SELECT")) {
      if (sid && sessions.has(sid)) {
        const sess = sessions.get(sid);
        return { rows: [{ sess }] };
      }
      return { rows: [] };
    }

    if (s.startsWith("INSERT") || s.startsWith("UPDATE")) {
      if (sid && params?.[1]) {
        sessions.set(sid, params[1]);
      }
      return { rows: [] };
    }

    if (s.startsWith("DELETE")) {
      if (sid) sessions.delete(sid);
      return { rows: [] };
    }

    return { rows: [] };
  }),
  connect: vi.fn(async () => ({ release: vi.fn() })),
  end: vi.fn(async () => {}),
  on: vi.fn(),
};

vi.mock("@neondatabase/serverless", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@neondatabase/serverless")>();
  return {
    ...actual,
    Pool: vi.fn(() => fakePool),
  };
});

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = "postgresql://fake:fake@localhost:5432/fake";
}

process.env.NODE_ENV = "test";
process.env.SESSION_SECRET = "test-secret-do-not-use-in-production";

afterEach(() => {
  sessions.clear();
});
