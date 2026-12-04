import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import express from "express";
import { setupAuth } from "../../server/auth";
import { registerRoutes } from "../../server/routes";
import { MockStorage } from "./mockStorage";
import { hashPassword } from "../../server/password";

function makeApp(storage: MockStorage) {
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  setupAuth(app, storage);
  registerRoutes(app, storage);
  return app;
}

async function loginAs(app: any, storage: MockStorage, username: string, password = "Secret1234!") {
  const hash = await hashPassword(password);
  await storage.createUser({ username, passwordHash: hash });
  const agent = request.agent(app);
  const loginRes = await agent.post("/api/auth/login").send({ username, password });
  // eslint-disable-next-line no-console
  console.log("LOGIN", username, loginRes.status, JSON.stringify(loginRes.body));
  return agent;
}

describe("Usage, dashboard, restriction integration (mock storage)", () => {
  let app: any;
  let storage: MockStorage;

  beforeEach(() => {
    storage = new MockStorage();
    app = makeApp(storage);
  });

  it("records usage and aggregates dashboard correctly", async () => {
    await storage.seedDefaultApplications();
    const agent = await loginAs(app, storage, "user1");

    const insta = (await storage.getApplicationByPackage("com.instagram.android"))!;
    await agent.post("/api/usage").send({ appId: insta.id, minutes: 40 });
    await agent.post("/api/usage").send({ appId: insta.id, minutes: 20 });
    const today = await agent.get("/api/usage/today");
    // eslint-disable-next-line no-console
    console.log("TODAY", today.status, JSON.stringify(today.body));
    expect(today.status).toBe(200);
    const instaUsage = today.body.usage.find((u: any) => u.appId === insta.id);
    expect(instaUsage.minutesUsed).toBe(60);

    const summary = await agent.get("/api/dashboard/summary");
    expect(summary.status).toBe(200);
    expect(summary.body.totalScreenTime).toBe(60);
    expect(summary.body.socialTime).toBe(60); // Instagram is social
    expect(summary.body.remainingAllowance).toBe(0); // no limits set
  });

  it("daily limit reached triggers restriction", async () => {
    await storage.seedDefaultApplications();
    const agent = await loginAs(app, storage, "user2");
    const insta = (await storage.getApplicationByPackage("com.instagram.android"))!;

    // set 30 min daily limit
    await agent.post("/api/user/applications").send({
      appId: insta.id,
      dailyLimitMinutes: 30,
      isRestricted: true,
    });

    await agent.post("/api/usage").send({ appId: insta.id, minutes: 35 });

    const status = await agent.get("/api/restriction/status");
    expect(status.status).toBe(200);
    const instaRes = status.body.restrictions.find((r: any) => r.appId === insta.id);
    expect(instaRes.dailyLimitReached).toBe(true);
    expect(instaRes.effectiveRestricted).toBe(true);
    expect(instaRes.reason).toBe("daily_limit_reached");
  });

  it("emergency override disables restriction", async () => {
    await storage.seedDefaultApplications();
    const agent = await loginAs(app, storage, "user3");
    const insta = (await storage.getApplicationByPackage("com.instagram.android"))!;
    await agent.post("/api/user/applications").send({ appId: insta.id, dailyLimitMinutes: 10, isRestricted: true });
    await agent.post("/api/usage").send({ appId: insta.id, minutes: 20 });

    let status = await agent.get("/api/restriction/status");
    expect(status.body.restrictions[0].effectiveRestricted).toBe(true);

    const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    await agent.post("/api/restriction/override").send({ reason: "emergency", expiresAt: future });
    status = await agent.get("/api/restriction/status");
    expect(status.body.isOverrideActive).toBe(true);
    expect(status.body.restrictions[0].effectiveRestricted).toBe(false);
    expect(status.body.restrictions[0].reason).toBe("override");
  });

  it("temporary pause disables restriction", async () => {
    await storage.seedDefaultApplications();
    const agent = await loginAs(app, storage, "user4");
    const insta = (await storage.getApplicationByPackage("com.instagram.android"))!;
    await agent.post("/api/user/applications").send({ appId: insta.id, dailyLimitMinutes: 10, isRestricted: true });
    await agent.post("/api/usage").send({ appId: insta.id, minutes: 20 });

    const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    await agent.post("/api/pause").send({ isPaused: true, expiresAt: future, reason: "dinner" });

    const status = await agent.get("/api/restriction/status");
    expect(status.body.isPaused).toBe(true);
    expect(status.body.restrictions[0].effectiveRestricted).toBe(false);
    expect(status.body.restrictions[0].reason).toBe("paused");
  });

  it("user cannot see another user's usage", async () => {
    await storage.seedDefaultApplications();
    const insta = (await storage.getApplicationByPackage("com.instagram.android"))!;

    const agentA = await loginAs(app, storage, "userA");
    await agentA.post("/api/usage").send({ appId: insta.id, minutes: 100 });

    const agentB = await loginAs(app, storage, "userB");
    const today = await agentB.get("/api/usage/today");
    expect(today.body.usage.length).toBe(0);

    const summary = await agentB.get("/api/dashboard/summary");
    expect(summary.body.totalScreenTime).toBe(0);
  });
});
