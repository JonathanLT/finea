import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeEach, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();
const entry = { type: "expense", category: "epargne", amountCents: 1500, date: "2026-12-10" };

beforeEach(resetDb);

it("records an entry sent several times only once (016-pwa-offline FR-008)", async () => {
  const agent = request.agent(app);
  await signInWithGoogle(agent, "a@example.com");
  const foyer = await createFoyerAs(agent, "Dupont");
  const goal = await agent.post(`/api/foyers/${foyer.id}/savings-goals`).send({ name: "Vacances" });
  await agent
    .patch(`/api/foyers/${foyer.id}/savings-goals/${goal.body.id}/default`)
    .send({ isDefault: true, version: 1 })
    .expect(200);

  const id = randomUUID();
  const send = () => agent.post(`/api/foyers/${foyer.id}/transactions`).send({ ...entry, id });
  // Several tabs coming back online at the same time, then a retry.
  const answers = [...(await Promise.all([send(), send(), send(), send()])), await send()];
  expect(answers.map((res) => [res.status, res.body.id])).toEqual(Array(5).fill([201, id]));

  const list = await agent.get(`/api/foyers/${foyer.id}/transactions`).expect(200);
  expect(list.body).toHaveLength(1);
  const goals = await agent.get(`/api/foyers/${foyer.id}/savings-goals`).expect(200);
  expect(goals.body[0].savedAmountCents).toBe(1500);
  const activity = await agent.get(`/api/foyers/${foyer.id}/activity`).expect(200);
  const created = activity.body.entries.filter(
    (e: { subject: string }) => e.subject === "transaction"
  );
  expect(created).toHaveLength(1);
});

it("never answers with an entry of someone else", async () => {
  const owner = request.agent(app);
  await signInWithGoogle(owner, "a@example.com");
  const foyer = await createFoyerAs(owner, "Dupont");
  const id = randomUUID();
  await owner
    .post(`/api/foyers/${foyer.id}/transactions`)
    .send({ ...entry, id })
    .expect(201);

  const stranger = request.agent(app);
  await signInWithGoogle(stranger, "b@example.com");
  const other = await createFoyerAs(stranger, "Martin");
  await stranger
    .post(`/api/foyers/${other.id}/transactions`)
    .send({ ...entry, id })
    .expect(404);
  await owner
    .post(`/api/foyers/${foyer.id}/transactions`)
    .send({ ...entry, id: "1" })
    .expect(400);
});
