import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "./db";
import { storage as defaultStorage } from "./storage";
import { hashPassword, comparePassword } from "./password";

const PgSessionStore = connectPgSimple(session);

class DebugMemoryStore extends session.MemoryStore {
  private sessions = new Map<string, session.SessionData>();

  constructor() {
    super();
  }
  
  get(sid: string, callback: (err: any, sess?: session.SessionData) => void) {
    const sess = this.sessions.get(sid);
    callback(null, sess);
  }
  
  set(sid: string, sess: session.SessionData, callback?: (err?: any) => void) {
    this.sessions.set(sid, sess);
    callback?.(null);
  }
  
  destroy(sid: string, callback?: (err?: any) => void) {
    this.sessions.delete(sid);
    callback?.(null);
  }
  
  all(callback: (err: any, obj?: { [sid: string]: session.SessionData } | null) => void) {
    const obj = Object.fromEntries(this.sessions.entries());
    callback(null, obj);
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
      passport.session()(req, res, async (err: any) => {
        if (err) return next(err);
        if (!req.user && req.session?.passport?.user) {
          const userId = req.session.passport.user;
          try {
            const user = await storage_.getUser(userId);
            if (!user) {
              return next();
            }
            const { passwordHash, passwordResetToken, ...safeUser } = user;
            req.user = safeUser;
            next();
          } catch (e) {
            next(e);
          }
        } else {
          next();
        }
      });
    } catch (syncErr) {
      next(syncErr);
    }
  };
}

export function setupAuth(app: any, storage_ = defaultStorage) {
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

  app.use(sessionMiddleware);
  app.use(passport.initialize());
  app.use(awaitPassportSession(storage_));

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
    try {
      const user = await storage_.getUser(id);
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