import request from "supertest";
import type { Agent } from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { emailSender } from "../../src/lib/emailSender.js";
import { renderEmail } from "../../src/lib/emailLayout.js";
import { prisma } from "../../src/lib/prisma.js";
import { sendDueNotifications } from "../../src/modules/notifications/notifications.service.js";
import { createFoyerAs, inviteAndGetToken, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();
const send = vi.mocked(emailSender.send);

describe("Email notifications (018)", () => {
  let agent: Agent;
  let foyerId: string;

  beforeEach(async () => {
    await resetDb();
    agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    foyerId = (await createFoyerAs(agent, "Dupont")).id;
    send.mockReset().mockResolvedValue(undefined);
  });

  const prefer = (preferences: object) => agent.patch("/api/auth/me").send(preferences).expect(200);
  const post = (path: string, body: object) =>
    agent.post(`/api/foyers/${foyerId}/${path}`).send(body).expect(201);
  const spend = (amountCents: number, date = "2026-12-10") =>
    post("transactions", { type: "expense", category: "loisirs", amountCents, date });
  const earn = (amountCents: number, date = "2026-12-01") =>
    post("transactions", { type: "income", category: "salaire", amountCents, date });
  const rent = (startDate: string) =>
    post("recurring-rules", {
      type: "expense",
      category: "logement",
      amountCents: 90000,
      frequency: "monthly",
      startDate,
      note: "Loyer"
    });
  /** What was sent since the last call. */
  async function run() {
    send.mockClear();
    await sendDueNotifications();
    return send.mock.calls.map(([to, email]) => ({ to, ...renderEmail(email) }));
  }

  it("sends nothing to a member who asked for nothing", async () => {
    await spend(100);
    expect(await run()).toEqual([]);
  });

  it("emails each alert once, and not before 8 a.m.", async () => {
    await prefer({ notifyAlerts: true });
    await spend(4550);

    vi.setSystemTime("2026-12-25T02:00:00Z");
    expect(await run()).toEqual([]);

    vi.setSystemTime("2026-12-25T12:00:00Z");
    const [email, ...others] = await run();
    expect(others).toEqual([]);
    expect(email).toMatchObject({
      to: "a@example.com",
      subject: "Dupont\u00a0: un point mérite votre attention"
    });
    expect(email.text).toContain("négatif de 45,50\u00a0€.");
    expect(email.text).toContain(`/foyers/${foyerId}/settings#notifications`);
    expect(await run()).toEqual([]);

    // Only what is new is worth another email.
    await agent
      .put(`/api/foyers/${foyerId}/budgets/loisirs`)
      .send({ amountCents: 1000 })
      .expect(204);
    const [second] = await run();
    expect(second.subject).toBe("Dupont\u00a0: un point mérite votre attention");
    expect(second.text).toContain("La catégorie Loisirs dépasse son budget");
    expect(second.text).not.toContain("négatif");
  });

  it("emails a likely overdraft, then a certain one, once each (026 FR-015)", async () => {
    await prefer({ notifyAlerts: true });
    await earn(1000);
    await agent
      .put(`/api/foyers/${foyerId}/budgets/loisirs`)
      .send({ amountCents: 31000 })
      .expect(204);
    const [likely] = await run();
    expect(likely.text).toContain("pourrait être négatif de 60,00\u00a0€");
    expect(await run()).toEqual([]);

    await post("transactions", {
      type: "expense",
      category: "logement",
      amountCents: 1001,
      date: "2026-12-20"
    });
    const [certain] = await run();
    expect(certain.text).toContain("sera négatif de 70,01\u00a0€");
    expect(await run()).toEqual([]);
  });

  it("lists the week's occurrences from Monday to Wednesday, once a week", async () => {
    await prefer({ notifyUpcoming: true });
    await earn(100000);
    await rent("2026-12-31");
    expect(await run()).toEqual([]); // Friday

    vi.setSystemTime("2026-12-29T12:00:00Z");
    const [email] = await run();
    expect(email.subject).toBe("Dupont\u00a0: vos échéances de la semaine");
    expect(email.text).toContain("- Loyer (31 décembre) : -900,00\u00a0€");
    vi.setSystemTime("2026-12-30T12:00:00Z");
    expect(await run()).toEqual([]);

    // Nothing is due the week after.
    vi.setSystemTime("2027-01-04T12:00:00Z");
    expect(await run()).toEqual([]);
  });

  it("sums up the previous month at the start of the next one, once", async () => {
    await prefer({ notifyMonthly: true });
    await earn(200000);
    await spend(30000);
    expect(await run()).toEqual([]);

    vi.setSystemTime("2027-01-02T12:00:00Z");
    const [email] = await run();
    expect(email.subject).toBe("Dupont\u00a0: votre bilan de décembre 2026");
    expect(email.text).toContain("- Revenus : 2\u202f000,00\u00a0€");
    expect(email.text).toContain("- Dépenses : 300,00\u00a0€");
    expect(email.text).toContain("- Solde à la fin du mois : 1\u202f700,00\u00a0€");
    expect(email.text).toContain("- Loisirs : 300,00\u00a0€");
    expect(await run()).toEqual([]);

    vi.setSystemTime("2027-02-06T12:00:00Z");
    expect(await run()).toEqual([]);
  });

  it("tries again after a failure, which is reported and does not affect the other members", async () => {
    const { token } = await inviteAndGetToken(agent, foyerId, "b@example.com");
    const other = request.agent(app);
    const { id: otherId } = await signInWithGoogle(other, "b@example.com", token);
    await prefer({ notifyAlerts: true });
    await other.patch("/api/auth/me").send({ notifyAlerts: true }).expect(200);
    await spend(100);

    send.mockImplementation(async (to) => {
      if (to === "a@example.com") throw new Error("SMTP down");
    });
    expect((await run()).map(({ to }) => to).sort()).toEqual(["a@example.com", "b@example.com"]);
    expect(await prisma.signalement.count({ where: { operation: "notifications.sendDue" } })).toBe(
      1
    );

    send.mockResolvedValue(undefined);
    expect((await run()).map(({ to }) => to)).toEqual(["a@example.com"]);

    // Someone who left no longer hears about the foyer's money.
    await agent.delete(`/api/foyers/${foyerId}/members/${otherId}`).expect(204);
    await agent.put(`/api/foyers/${foyerId}/budgets/loisirs`).send({ amountCents: 1 }).expect(204);
    expect((await run()).map(({ to }) => to)).toEqual(["a@example.com"]);
  });

  it("sends a test email on request, and says so when it cannot", async () => {
    await agent.post("/api/notifications/test").expect(204);
    expect(send.mock.calls[0][0]).toBe("a@example.com");

    send.mockRejectedValueOnce(new Error("SMTP down"));
    const res = await agent.post("/api/notifications/test").expect(502);
    expect(res.body.message).toBe(
      "L'e-mail n'a pas pu être envoyé. Réessayez dans quelques minutes."
    );
    await request(app).post("/api/notifications/test").expect(401);
  });
});
