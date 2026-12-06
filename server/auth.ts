import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "./db";
import { storage as defaultStorage } from "./storage";
import { hashPassword, comparePassword } from "./password";

const PgSessionStore = connectPgSimple(session);

class DebugMemoryStore extends session.MemoryStore {
  constructor() {
    super();
    this.sessions = new Map();
  }
  
  get(sid: string, callback: (err: any, sess?: any) => void) {
    console.log("[MEMORY_STORE] GET:", sid);
    const sess = this.sessions.get(sid);
    callback(null, sess);
  }
  
  set(sid: string, sess: any, callback?: (err?: any) => void) {
    console.log("[MEMORY_STORE] SET:", sid, "passport:", sess?.passport);
    this.sessions.set(sid, sess);
    callback?.(null);
  }
  
  destroy(sid: string, callback?: (err?: any) => void) {
    console.log("[MEMORY_STORE] DESTROY:", sid);
    this.sessions.delete(sid);
    callback?.(null);
  }
  
  all(callback: (err: any, sessions?: any[]) => void) {
    callback(null, Array.from(this.sessions.entries()));
  }
  
  clear(callback?: (err?: any) => void) {
    this.sessions.clear();
    callback?.(null);
  }
  
  length(callback: (err: any, length: number) => void) {
    callback(null, this.sessions.size);
  }
}

function awaitPassportSession(storage_: any) {
  return (req: any, res: any, next: any) => {
    try {
      console.log("[AWAIT_SESSION] passport._deserializeUser:", passport._deserializeUser ? "exists" : "none");
      passport.session()(req, res, async (err: any) => {
        if (err) return next(err);
        console.log("[AWAIT_SESSION] Session ID:", req.sessionID, "Session:", JSON.stringify(req.session));
        if (!req.user && req.session?.passport?.user) {
          const userId = req.session.passport.user;
          try {
            const user = await storage_.getUser(userId);
            if (!user) {
              console.log("[AWAIT_SESSION] User not found for ID:", userId);
              return next();
            }
            const { passwordHash, passwordResetToken, ...safeUser } = user;
            req.user = safeUser;
            console.log("[AWAIT_SESSION] Set req.user:", req.user.username);
            next();
          } catch (e) {
            console.error("[AWAIT_SESSION] Error:", e);
            next(e);
          }
        } else {
          console.log("[AWAIT_SESSION] Skipping, req.user:", req.user?.username, "session.passport:", req.session?.passport);
          next();
        }
      });
    } catch (syncErr) {
      console.error("[AWAIT_SESSION] Sync error:", syncErr);
      next(syncErr);
    }
  };
}

export function setupAuth(app: any, storage_ = defaultStorage) {
  console.log("[SETUP_AUTH] Called with storage instanceId:", storage_.instanceId);
  const sessionStore =
    process.env.NODE_ENV === "test"
      ? new DebugMemoryStore()
      : new PgSessionStore({ pool, createTableIfMissing: false });

  const sessionMiddleware = session({
    store: sessionStore,
    secret: (() => {
      const secret = process.env.SESSION_SECRET;
      if (!secret && process.env.NODE_ENV === "production") {
        throw new Error("SESSION_SECRET must be set in production");
      }
      return secret || "dev-secret-change-in-production";
    })(),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
    },
  });

  app.use((req, res, next) => {
    console.log("[SESSION_MIDDLEWARE] Before session, Cookie:", req.headers.cookie);
    sessionMiddleware(req, res, (err) => {
      console.log("[SESSION_MIDDLEWARE] After session, sessionID:", req.sessionID, "session:", req.session ? "exists" : "none", "err:", err);
      next(err);
    });
  });

app.use((req, res, next) => {
  console.log("[PASSPORT_INIT] Before passport.initialize");
  passport.initialize()(req, res, (err) => {
    console.log("[PASSPORT_INIT] After passport.initialize, err:", err);
    next(err);
  });
});

app.use((req, res, next) => {
  console.log("[BEFORE_AWAIT] About to call awaitPassportSession");
  awaitPassportSession(storage_)(req, res, (err) => {
    console.log("[AFTER_AWAIT] awaitPassportSession done, err:", err);
    next(err);
  });
});

  passport.use(
    new LocalStrategy(
      { usernameField: "username" },
      async (username, password, done) => {
        try {
          const user = await storage_.getUserByUsername(username);
          if (!user || !user.passwordHash) {
            return done(null, false, { message: "Invalid username or password" });
          }
          const match = await comparePassword(password, user.passwordHash);
          if (!match) {
            return done(null, false, { message: "Invalid username or password" });
          }
          return done(null, user);
        } catch (err) {
          return done(err);
        }
      }
    )
  );

  passport.serializeUser((user: any, done) => {
    done(null, user.id);
  });

  // Clear any existing deserializers (important for test isolation where setupAuth is called multiple times)
  (passport as any)._deserializers = [];

  passport.deserializeUser(async (id: number, done) => {
    console.log("[DESERIALIZE] Called with id:", id, "storage_ instanceId:", storage_.instanceId, "storage_ users:", storage_.users.length, "storage_ user[0]:", storage_.users[0]?.username);
    try {
      const user = await storage_.getUser(id);
      console.log("[DESERIALIZE] Found user:", user?.username, "id:", user?.id);
      if (!user) {
        return done(null, false);
      }
      const { passwordHash, passwordResetToken, ...safeUser } = user;
      done(null, safeUser);
    } catch (err) {
      done(err);
    }
  });
}

export function requireAuth(req: any, res: any, next: any) {
  console.log("[REQUIRE_AUTH] isAuthenticated:", req.isAuthenticated(), "user:", req.user ? req.user.username : "none", "path:", req.path);
  if (!req.isAuthenticated() || !req.user) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  return next();
}

export type AuthenticatedUser = {
  id: number;
  username: string;
  email?: string;
  role: string;
};

export { hashPassword, comparePassword };
