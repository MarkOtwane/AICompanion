import { vi, afterEach } from "vitest";

// In-memory session store backing connect-pg-simple so login sessions persist
// across requests in tests without a real PostgreSQL database.
const sessions = new Map<string, string>();

function getSessionId(sql: string, params?: any[]): string | null {
  // connect-pg-simple uses: SELECT sess FROM session WHERE sid = $1
  // or: INSERT INTO session (sid, sess, expire) VALUES ($1, $2, $3)
  // or: UPDATE session SET sess = $1, expire = $2 WHERE sid = $3
  // or: DELETE FROM session WHERE sid = $1
  const match = String(sql).match(/\$(\d+)/);
  if (!match) return null;
  const paramIndex = parseInt(match[1], 10) - 1;
  return params?.[paramIndex] ?? null;
}

const fakePool = {
  query: vi.fn(async (sql: string, params?: any[]) => {
    const s = String(sql).trimStart().toUpperCase();
    const sid = getSessionId(sql, params);

    if (s.startsWith("SELECT")) {
      if (sid && sessions.has(sid)) {
        return { rows: [{ sess: sessions.get(sid) }] };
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

// Rate limiting is disabled in the test environment.
process.env.NODE_ENV = "test";
process.env.SESSION_SECRET = "test-secret-do-not-use-in-production";

// Reset sessions between tests
afterEach(() => {
  sessions.clear();
});
