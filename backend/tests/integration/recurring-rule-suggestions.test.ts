import request from "supertest";
import { beforeEach, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

beforeEach(resetDb);

it("suggests what the members keep recording by hand, until a rule does it", async () => {
  const agent = request.agent(app);
  await signInWithGoogle(agent, "a@example.com");
  const url = `/api/foyers/${(await createFoyerAs(agent, "Dupont")).id}`;
  const record = async (note: string | undefined, amountCents: number, ...dates: string[]) => {
    for (const date of dates) {
      await agent
        .post(`${url}/transactions`)
        .send({ type: "expense", category: "abonnements", amountCents, date, note })
        .expect(201);
    }
  };
  const suggestions = async () =>
    (await agent.get(`${url}/recurring-rules/suggestions`).expect(200)).body;

  await record("Netflix", 1349, "2026-10-13", "2026-11-13", "2026-12-14");
  await record("Salle de sport", 2990, "2026-03-05", "2026-04-05", "2026-05-05");
  await record("Cinéma", 1000, "2026-11-03", "2026-12-19");
  await record(undefined, 500, "2026-10-01", "2026-11-01", "2026-12-01");
  const [netflix, ...others] = await suggestions();
  expect(netflix).toEqual({
    accountId: null,
    type: "expense",
    category: "abonnements",
    amountCents: 1349,
    note: "Netflix",
    frequency: "monthly",
    count: 3,
    startDate: "2027-01-13"
  });
  expect(others).toEqual([]);

  // As the form sends it, once the suggestion was accepted.
  const { body } = await agent.post(`${url}/recurring-rules`).send(netflix).expect(201);
  expect(await suggestions()).toEqual([]);
  // Someone who deletes the rule has no use for it.
  await agent.delete(`${url}/recurring-rules/${body.id}?version=${body.version}`).expect(204);
  expect(await suggestions()).toEqual([]);

  const stranger = request.agent(app);
  await signInWithGoogle(stranger, "b@example.com");
  await stranger.get(`${url}/recurring-rules/suggestions`).expect(403);
});
