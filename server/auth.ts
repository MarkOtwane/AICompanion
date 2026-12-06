import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "./db";
import { storage as defaultStorage } from "./storage";
import { hashPassword, comparePassword } from "./password";

const PgSessionStore = connectPgSimple(session);

function awaitPassportSession() {
  return (req: any, res: any, next: any) => {
    passport.session()(req, res, (err: any) => {
      if (err) return next(err);
      if (!req.user && req.session?.passport?.user) {
        const userId = req.session.passport.user;
        return new Promise<void>((resolve, reject) => {
          passport.deserializeUser(userId, (err: any, user: any) => {
            if (err) return reject(err);
            req.user = user;
            req.login(user, (loginErr: any) => {
              if (loginErr) return reject(loginErr);
              resolve();
            });
          });
        }).then(() => next()).catch(next);
      }
      next();
    });
  };
}

export function setupAuth(app: any, storage_ = defaultStorage) {
  const sessionStore =
    process.env.NODE_ENV === "test"
      ? new session.MemoryStore()
      : new PgSessionStore({ pool, createTableIfMissing: false });

  app.use(
    session({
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
    })
  );

  app.use(passport.initialize());
  app.use(awaitPassportSession());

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

  passport.deserializeUser(async (id: number, done) => {
    try {
      console.log(`[DESERIALIZE] storage_ id: ${storage_.constructor.name}, users count: ${storage_.users?.length ?? 'N/A'}`);
      const user = await storage_.getUser(id);
      if (!user) return done(null, false);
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
