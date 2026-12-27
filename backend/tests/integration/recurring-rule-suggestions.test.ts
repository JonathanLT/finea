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

it("suggests a salary that varies once, whatever its rule's amount", async () => {
  const agent = request.agent(app);
  await signInWithGoogle(agent, "a@example.com");
  const url = `/api/foyers/${(await createFoyerAs(agent, "Dupont")).id}`;
  const csv = [
    "date,amountCents,type,category,note",
    "2026-10-01,242433,income,salaire,Salaire A",
    "2026-11-01,259732,income,salaire,Salaire A",
    "2026-12-01,249214,income,salaire,Salaire A"
  ].join("\n");
  const file = { fileName: "a.csv", csv };
  const { body: preview } = await agent.post(`${url}/imports/preview`).send(file).expect(200);
  expect(preview.recurringGroups).toMatchObject([{ note: "Salaire A", amountCents: 249214 }]);
  // Declined, it stays available among the suggestions.
  await agent
    .post(`${url}/imports/confirm`)
    .send({ ...file, declinedRecurringGroupKeys: [preview.recurringGroups[0].key] })
    .expect(201);
  const suggestions = async () =>
    (await agent.get(`${url}/recurring-rules/suggestions`).expect(200)).body;
  const [salary, ...others] = await suggestions();
  expect(salary).toMatchObject({
    category: "salaire",
    amountCents: 249214,
    startDate: "2027-01-01"
  });
  expect(others).toEqual([]);

  const accepted = { ...salary, amountCents: 250000 };
  const { body } = await agent.post(`${url}/recurring-rules`).send(accepted).expect(201);
  expect(await suggestions()).toEqual([]);
  await agent.delete(`${url}/recurring-rules/${body.id}?version=${body.version}`).expect(204);
  expect(await suggestions()).toEqual([]);
});

it("keeps suggesting the other transfers of the same amount", async () => {
  const agent = request.agent(app);
  await signInWithGoogle(agent, "a@example.com");
  const url = `/api/foyers/${(await createFoyerAs(agent, "Dupont")).id}`;
  for (const note of ["Virement A", "Virement B"]) {
    for (const date of ["2026-10-01", "2026-11-05", "2026-12-07"]) {
      await agent
        .post(`${url}/transactions`)
        .send({ type: "expense", category: "autre", amountCents: 5000, date, note })
        .expect(201);
    }
  }
  const suggestions = async () =>
    (await agent.get(`${url}/recurring-rules/suggestions`).expect(200)).body;
  const [first, second, ...others] = await suggestions();
  expect(others).toEqual([]);
  await agent.post(`${url}/recurring-rules`).send(first).expect(201);
  expect(await suggestions()).toEqual([second]);
  // Accepted under another name, it is not suggested again.
  await agent
    .post(`${url}/recurring-rules`)
    .send({ ...second, note: "Livret" })
    .expect(201);
  expect(await suggestions()).toEqual([]);
});
