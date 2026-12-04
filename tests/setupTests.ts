import { vi } from "vitest";

// In-memory session store backing connect-pg-simple so login sessions persist
// across requests in tests without a real PostgreSQL database.
const fakePool = {
  // Holds the single active session for the current test (enough for our
  // single-user-per-test flows). connect-pg-simple's exact SQL/param order
  // varies by version, so we sidestep sid-matching and just track the latest
  // session payload.
  query: vi.fn(async (sql: string, params?: any[]) => {
    const s = String(sql);
    const sess = params?.[1];
    // connect-pg-simple GET
    if (s.trimStart().toUpperCase().startsWith("SELECT")) {
      return { rows: lastSession ? [{ sess: lastSession }] : [] };
    }
    // connect-pg-simple INSERT / UPDATE upsert
    if (sess) {
      lastSession = sess;
      return { rows: [] };
    }
    // connect-pg-simple DESTROY
    if (s.includes("DELETE")) {
      lastSession = null;
      return { rows: [] };
    }
    return { rows: [] };
  }),
  connect: vi.fn(async () => ({ release: vi.fn() })),
  end: vi.fn(async () => {}),
  on: vi.fn(),
};
let lastSession: string | null = null;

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
