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
  await agent.post("/api/auth/login").send({ username, password });
  return agent;
}

describe("Activities and gaming integration (mock storage)", () => {
  let app: any;
  let storage: MockStorage;

  beforeEach(() => {
    storage = new MockStorage();
    app = makeApp(storage);
  });

  it("creates activity, starts/ends session, verifies it", async () => {
    const agent = await loginAs(app, storage, "reader");

    const created = await agent.post("/api/activities").send({
      name: "Reading",
      description: "Read a book",
      startTime: "08:00",
      durationMinutes: 20,
      verificationMethod: "confirmation",
      priority: "high",
    });
    expect(created.status).toBe(201);
    const activityId = created.body.activity.id;

    const list = await agent.get("/api/activities");
    expect(list.body.activities.length).toBe(1);

    // start session
    const start = await agent.post(`/api/activities/${activityId}/sessions`);
    expect(start.status).toBe(201);
    const sessionId = start.body.session.id;

    // cannot start second active session
    const dup = await agent.post(`/api/activities/${activityId}/sessions`);
    expect(dup.status).toBe(409);

    // end session
    const ended = await agent.post(`/api/activities/sessions/${sessionId}/end`).send({ elapsedMinutes: 20 });
    expect(ended.status).toBe(200);

    // verify via confirmation
    const verified = await agent
      .post(`/api/activities/sessions/${sessionId}/verify`)
      .send({ method: "confirmation", evidence: "user confirmed" });
    expect(verified.status).toBe(200);
    expect(verified.body.session.verified).toBe(true);
    expect(verified.body.session.verificationMethod).toBe("confirmation");

    // user cannot verify another user's session
    const agent2 = await loginAs(app, storage, "reader2");
    const forbidden = await agent2
      .post(`/api/activities/sessions/${sessionId}/verify`)
      .send({ method: "confirmation", evidence: "x" });
    expect(forbidden.status).toBe(403);
  });

  it("gaming config and session limits enforced", async () => {
    const agent = await loginAs(app, storage, "gamer");

    await agent.post("/api/gaming/config").send({
      dailyLimitMinutes: 60,
      weeklyLimitMinutes: 300,
      sessionLimitMinutes: 30,
      mandatoryBreakMinutes: 15,
      isEnabled: true,
    });

    const config = await agent.get("/api/gaming/config");
    expect(config.body.config.isEnabled).toBe(true);
    expect(config.body.config.dailyLimitMinutes).toBe(60);

    // start gaming session
    const started = await agent.post("/api/gaming/sessions").send({ appId: null });
    expect(started.status).toBe(201);
    const sessionId = started.body.session.id;

    const active = await agent.get("/api/gaming/sessions");
    // can't start a second active session
    const dup = await agent.post("/api/gaming/sessions").send({ appId: null });
    expect(dup.status).toBe(409);

    // end session
    const ended = await agent.post(`/api/gaming/sessions/${sessionId}/end`).send({
      minutes: 25,
      breakReminders: 1,
    });
    expect(ended.status).toBe(200);
    expect(ended.body.session.minutes).toBe(25);
  });

  it("activity verification distinguishes elapsed vs verified", async () => {
    const agent = await loginAs(app, storage, "verifier");
    const created = await agent.post("/api/activities").send({
      name: "Study",
      durationMinutes: 30,
      verificationMethod: "quiz",
    });
    const activityId = created.body.activity.id;

    const start = await agent.post(`/api/activities/${activityId}/sessions`);
    const sessionId = start.body.session.id;
    await agent.post(`/api/activities/sessions/${sessionId}/end`).send({ elapsedMinutes: 30 });

    // elapsed recorded but NOT verified yet
    const sessions = await agent.get("/api/activities/sessions");
    const s = sessions.body.sessions.find((x: any) => x.id === sessionId);
    expect(s.elapsedMinutes).toBe(30);
    expect(s.verified).toBe(false);

    // after verification, verified=true
    await agent.post(`/api/activities/sessions/${sessionId}/verify`).send({ method: "quiz", evidence: "score 8/10" });
    const after = await agent.get("/api/activities/sessions");
    const s2 = after.body.sessions.find((x: any) => x.id === sessionId);
    expect(s2.verified).toBe(true);
    expect(s2.verificationMethod).toBe("quiz");
    expect(s2.evidence).toBe("score 8/10");
  });
});
