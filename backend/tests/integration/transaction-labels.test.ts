import request from "supertest";
import { beforeEach, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

beforeEach(resetDb);

it("lists the labels typed by the members, the latest first, with their category", async () => {
  const agent = request.agent(app);
  await signInWithGoogle(agent, "a@example.com");
  const url = `/api/foyers/${(await createFoyerAs(agent, "Dupont")).id}`;
  const record = (date: string, category: string, note?: string) =>
    agent
      .post(`${url}/transactions`)
      .send({ type: "expense", category, amountCents: 100, date, note })
      .expect(201);
  await record("2026-12-01", "autre", "Marché");
  await record("2026-12-10", "alimentation", "Marché");
  await record("2026-12-11", "alimentation", "Marché");
  await record("2026-12-05", "loisirs", "Cinéma");
  await record("2026-12-20", "loisirs", "");
  await record("2026-12-21", "loisirs");
  await agent
    .post(`${url}/imports/confirm`)
    .send({ fileName: "a.csv", csv: "Date;Libellé;Montant\n2026-12-22;CB CINEMA 21/12;-10" })
    .expect(201);

  expect((await agent.get(`${url}/transactions/labels`).expect(200)).body).toEqual([
    { note: "Marché", type: "expense", category: "alimentation" },
    { note: "Cinéma", type: "expense", category: "loisirs" },
    { note: "Marché", type: "expense", category: "autre" }
  ]);

  const stranger = request.agent(app);
  await signInWithGoogle(stranger, "b@example.com");
  await stranger.get(`${url}/transactions/labels`).expect(403);
});
