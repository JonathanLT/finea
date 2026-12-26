import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("User Story 2: see all goals alongside the household's balance", () => {
  beforeEach(resetDb);

  it("lists each goal with its own independent progress, and reduces the balance by their combined total", async () => {
    const agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    const foyer = await createFoyerAs(agent, "Dupont");

    await agent
      .post(`/api/foyers/${foyer.id}/transactions`)
      .send({ type: "income", category: "salaire", amountCents: 300000, date: "2026-12-05" })
      .expect(201);

    const vacation = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Vacances", targetAmountCents: 100000 })
      .expect(201);
    const car = await agent
      .post(`/api/foyers/${foyer.id}/savings-goals`)
      .send({ name: "Voiture", targetAmountCents: 500000 })
      .expect(201);

    await agent
      .post(`/api/foyers/${foyer.id}/savings-goals/${vacation.body.id}/entries`)
      .send({ type: "contribution", amountCents: 40000, date: "2026-12-10", version: 1 })
      .expect(201);
    await agent
      .post(`/api/foyers/${foyer.id}/savings-goals/${car.body.id}/entries`)
      .send({ type: "contribution", amountCents: 100000, date: "2026-12-12", version: 1 })
      .expect(201);

    const list = await agent.get(`/api/foyers/${foyer.id}/savings-goals`).expect(200);
    const byName = Object.fromEntries(list.body.map((g: { name: string }) => [g.name, g]));
    expect(byName["Vacances"]).toMatchObject({ savedAmountCents: 40000, progressPercent: 40 });
    expect(byName["Voiture"]).toMatchObject({ savedAmountCents: 100000, progressPercent: 20 });

    const dashboard = await agent.get(`/api/foyers/${foyer.id}/dashboard`).expect(200);
    expect(dashboard.body.currentBalanceCents).toBe(300000 - 40000 - 100000);
  });
});
