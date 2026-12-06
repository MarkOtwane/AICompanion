import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import express from "express";
import { setupAuth } from "../../server/auth";
import { registerRoutes } from "../../server/routes";
import { MockStorage } from "./mockStorage";
import { hashPassword, comparePassword } from "../../server/password";

function makeApp(storage: MockStorage) {
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  
  app.use((req, res, next) => {
    console.log("[MAKEAPP] Request:", req.method, req.path, "Cookie:", req.headers.cookie);
    next();
  });
  
  setupAuth(app, storage);
  registerRoutes(app, storage);
  return app;
}

describe("Auth integration (mock storage)", () => {
  let app: any;
  let storage: MockStorage;

  beforeEach(() => {
    storage = new MockStorage();
    app = makeApp(storage);
  });

  it("registers a user and returns sanitized user (no passwordHash)", async () => {
    console.log("[TEST 1] Using app with stack length:", app._router?.stack?.length);
    const res = await request(app)
      .post("/api/auth/register")
      .send({ username: "alice", email: "alice@example.com", password: "Secret1234!" });
    expect(res.status).toBe(201);
    expect(res.body.user.username).toBe("alice");
    expect(res.body.user.email).toBe("alice@example.com");
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.passwordResetToken).toBeUndefined();
  });

  it("rejects duplicate username", async () => {
    await storage.createUser({ username: "bob", email: "bob@example.com", passwordHash: "x" });
    const res = await request(app)
      .post("/api/auth/register")
      .send({ username: "bob", email: "bob@example.com", password: "Secret1234!" });
    expect(res.status).toBe(409);
  });

  it("rejects weak password (min 8 chars)", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ username: "carol", password: "short" });
    expect(res.status).toBe(400);
  });

  it("login fails with wrong password", async () => {
    await storage.createUser({ username: "dave", passwordHash: await hashPasswordHelper("Secret1234!") });
    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: "dave", password: "WrongPassword!" });
    expect(res.status).toBe(401);
  });

  it("login succeeds and sets session cookie", async () => {
    const hash = await hashPasswordHelper("Secret1234!");
    await storage.createUser({ username: "erin", passwordHash: hash });
    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: "erin", password: "Secret1234!" });
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe("erin");
    expect(res.headers["set-cookie"]).toBeDefined();
  });

  it("requires auth for /api/auth/me", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  it("returns me after login (session persists)", async () => {
    const agent = request.agent(app);
    console.log("[TEST] Using app with stack length:", app._router?.stack?.length);
    const hash = await hashPasswordHelper("Secret1234!");
    await storage.createUser({ username: "frank", passwordHash: hash });
    console.log("[TEST] storage instanceId:", storage.instanceId, "users:", storage.users.length);
    const loginRes = await agent.post("/api/auth/login").send({ username: "frank", password: "Secret1234!" });
    console.log("[TEST] Login response status:", loginRes.status, "cookie:", loginRes.headers["set-cookie"]);
    console.log("[TEST] Making me request with agent...");
    const me = await agent.get("/api/auth/me");
    console.log("[TEST] Me response status:", me.status, "body:", me.body);
    
    // Also test with direct request using the cookie
    const cookie = loginRes.headers["set-cookie"];
    console.log("[TEST] Making me request with direct request and cookie...");
    const meDirect = await request(app)
      .get("/api/auth/me")
      .set("Cookie", cookie);
    console.log("[TEST] Me direct response status:", meDirect.status, "body:", meDirect.body);
    
    // Test without cookie
    console.log("[TEST] Making me request without cookie...");
    const meNoCookie = await request(app).get("/api/auth/me");
    console.log("[TEST] Me no-cookie response status:", meNoCookie.status, "body:", meNoCookie.body);
    
    expect(me.status).toBe(200);
    expect(me.body.user.username).toBe("frank");
  });

  it("password reset request returns success without revealing existence", async () => {
    const res = await request(app)
      .post("/api/auth/password-reset/request")
      .send({ username: "nonexistent" });
    expect(res.status).toBe(200);
    expect(res.body.resetToken).toBeUndefined(); // no account → no token generated
    expect(res.body.message).toBe("If the account exists, a reset link has been sent");
  });

  it("password reset confirm works with valid token (non-production leaks token)", async () => {
    process.env.NODE_ENV = "test";
    const res = await request(app)
      .post("/api/auth/password-reset/request")
      .send({ username: "grace" });
    await storage.createUser({ username: "grace", passwordHash: "old" });
    const res2 = await request(app)
      .post("/api/auth/password-reset/request")
      .send({ username: "grace" });
    expect(res2.status).toBe(200);
    const token = (res2.body as any).resetToken;
    expect(typeof token).toBe("string");
    const confirm = await request(app)
      .post("/api/auth/password-reset/confirm")
      .send({ token, password: "NewSecret1234!" });
    expect(confirm.status).toBe(200);
    // old password should no longer match
    const user = await storage.getUserByUsername("grace");
    expect(await comparePassword("NewSecret1234!", user!.passwordHash)).toBe(true);
    expect(await comparePassword("old", user!.passwordHash)).toBe(false);
    expect(user!.passwordResetToken).toBeNull();
  });

  it("logout clears session", async () => {
    const agent = request.agent(app);
    const hash = await hashPasswordHelper("Secret1234!");
    await storage.createUser({ username: "heidi", passwordHash: hash });
    await agent.post("/api/auth/login").send({ username: "heidi", password: "Secret1234!" });
    await agent.post("/api/auth/logout");
    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(401);
  });
});

async function hashPasswordHelper(p: string) {
  return hashPassword(p);
}
