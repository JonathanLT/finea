import request from "supertest";
import type { Agent } from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendNotification, WebPushError } from "web-push";
import { createApp } from "../../src/app.js";
import { emailSender } from "../../src/lib/emailSender.js";
import { prisma } from "../../src/lib/prisma.js";
import { sendDueNotifications } from "../../src/modules/notifications/notifications.service.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

vi.mock("web-push", async (importActual) => ({
  ...(await importActual<typeof import("web-push")>()),
  sendNotification: vi.fn()
}));

const app = createApp();
const send = vi.mocked(sendNotification);
const URL = "/api/notifications/push";
const device = (id: string, host = "fcm.googleapis.com") => ({
  endpoint: `https://${host}/fcm/send/${id}`,
  keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) }
});

describe("Push notifications (038)", () => {
  let agent: Agent;
  let foyerId: string;

  beforeEach(async () => {
    await resetDb();
    await prisma.signalement.deleteMany();
    vi.mocked(emailSender.send).mockReset().mockResolvedValue(undefined);
    send.mockReset().mockResolvedValue({ statusCode: 201, body: "", headers: {} });
    vi.stubEnv("VAPID_PUBLIC_KEY", "public");
    vi.stubEnv("VAPID_PRIVATE_KEY", "private");
    agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    foyerId = (await createFoyerAs(agent, "Dupont")).id;
  });
  afterEach(() => void vi.unstubAllEnvs());

  const endpoints = async (of = agent) => (await of.get(URL).expect(200)).body.endpoints;
  const sent = () =>
    send.mock.calls.map(([to, payload]) => ({
      to: to.endpoint.split("/").pop(),
      ...JSON.parse(String(payload))
    }));
  /** An overdraft, for a member who wants to hear of it. */
  async function overdraw() {
    await agent.patch("/api/auth/me").send({ notifyAlerts: true }).expect(200);
    await agent
      .post(`/api/foyers/${foyerId}/transactions`)
      .send({ type: "expense", category: "loisirs", amountCents: 4550, date: "2026-12-10" })
      .expect(201);
    send.mockClear();
  }

  it("confirms on the device, then sends the subject of each email once, without an amount", async () => {
    await agent.put(URL).send(device("phone")).expect(204);
    expect(sent()).toEqual([
      { to: "phone", title: "Les notifications de Finéa arrivent bien sur cet appareil", path: "/" }
    ]);
    await overdraw();
    await sendDueNotifications();
    await sendDueNotifications();
    expect(sent()).toEqual([
      {
        to: "phone",
        title: "Dupont\u00a0: un point mérite votre attention",
        path: `/foyers/${foyerId}/dashboard`
      }
    ]);
    expect(emailSender.send).toHaveBeenCalledTimes(1);
  });

  it("forgets a device that is gone, records other failures, and still emails", async () => {
    await agent.put(URL).send(device("gone")).expect(204);
    await agent.put(URL).send(device("down")).expect(204);
    await agent.put(URL).send(device("fine")).expect(204);
    await overdraw();
    send.mockImplementation(async ({ endpoint }) => {
      const code = endpoint.endsWith("gone") ? 410 : endpoint.endsWith("down") ? 500 : 201;
      if (code !== 201) throw new WebPushError("Refused", code, {}, "", endpoint);
      return { statusCode: 201, body: "", headers: {} };
    });
    await sendDueNotifications();
    expect(sent()).toHaveLength(3);
    expect(emailSender.send).toHaveBeenCalledTimes(1);
    expect((await endpoints()).sort()).toEqual([device("down").endpoint, device("fine").endpoint]);
    expect(await prisma.signalement.findMany()).toMatchObject([
      { operation: "notifications.push" }
    ]);
  });

  it("gives a device to the last member who turned it on, and stops with the account", async () => {
    await agent.put(URL).send(device("shared")).expect(204);
    const other = request.agent(app);
    await signInWithGoogle(other, "b@example.com");
    await other.put(URL).send(device("shared")).expect(204);
    expect(await endpoints()).toEqual([]);
    expect(await endpoints(other)).toEqual([device("shared").endpoint]);
    await other.delete("/api/auth/me").expect(204);
    expect(await prisma.pushSubscription.count()).toBe(0);
  });

  it("silences the other devices when they are signed out", async () => {
    await agent.put(URL).send(device("lost")).expect(204);
    await agent.put(URL).send(device("here")).expect(204);
    await agent
      .post("/api/auth/logout-others")
      .send({ endpoint: device("here").endpoint })
      .expect(204);
    expect(await endpoints()).toEqual([device("here").endpoint]);
    await agent.post("/api/auth/logout-others").expect(204);
    expect(await endpoints()).toEqual([]);
  });

  it("only writes to the push services of browsers, for someone signed in", async () => {
    await request(app).put(URL).send(device("x")).expect(401);
    for (const host of ["localhost", "169.254.169.254", "evil-fcm.googleapis.com.evil.test"]) {
      await agent.put(URL).send(device("x", host)).expect(400);
    }
    const plain = { ...device("x"), endpoint: "http://fcm.googleapis.com/x" };
    await agent.put(URL).send(plain).expect(400);
    for (const host of ["web.push.apple.com", "updates.push.services.mozilla.com"]) {
      await agent.put(URL).send(device("x", host)).expect(204);
    }
  });

  it("offers nothing without keys", async () => {
    vi.stubEnv("VAPID_PRIVATE_KEY", "");
    expect((await agent.get(URL).expect(200)).body).toEqual({ publicKey: null, endpoints: [] });
  });
});
