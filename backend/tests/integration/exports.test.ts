import request from "supertest";
import type { Agent } from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { LANGUAGES } from "../../src/lib/i18n.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

describe("Data export (013)", () => {
  let agent: Agent;
  let base: string;

  beforeEach(async () => {
    await resetDb();
    agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    await agent.patch("/api/auth/me").send({ firstName: "Camille", lastName: "Martin" });
    base = `/api/foyers/${(await createFoyerAs(agent, "Dupont")).id}`;
  });

  const post = async (path: string, body: object) =>
    (await agent.post(`${base}/${path}`).send(body).expect(201)).body;
  const spend = (note: string | undefined, date: string, category = "loisirs") =>
    post("transactions", { type: "expense", category, amountCents: 123456, date, note });
  async function download(kind: string, query = {}, language = "fr") {
    const res = await agent
      .get(`${base}/exports/${kind}`)
      .query(query)
      .set("Accept-Language", language)
      .expect(200)
      .expect("Content-Type", "text/csv; charset=utf-8")
      .expect("Content-Disposition", `attachment; filename=finea-${kind}.csv`);
    expect(res.text[0]).toBe("\ufeff");
    return res.text.slice(1).split("\r\n");
  }

  it("lists the transactions of a period, or a header alone when there are none", async () => {
    await spend("Concert", "2026-12-10");
    await spend("Trop tôt", "2026-11-30");
    const header = "Date;Type;Catégorie;Montant (EUR);Libellé;Objectif d'épargne;Saisie par";
    expect(
      await download("transactions", { dateFrom: "2026-12-01", dateTo: "2026-12-10" })
    ).toEqual([header, '2026-12-10;Dépense;Loisirs;"1234,56";Concert;;Camille Martin']);
    expect(await download("transactions", { dateFrom: "2027-01-01" })).toEqual([header]);
    expect(await download("transactions")).toHaveLength(3);
  });

  it("keeps a text from breaking the file, or from running as a formula", async () => {
    await spend('=HYPERLINK("http://evil.example";"x")', "2026-12-10");
    await spend('Café "Le; Zinc"\nsuite', "2026-12-11");
    const text = (await download("transactions")).join("\r\n");
    expect(text).toContain(`;"'=HYPERLINK(""http://evil.example"";""x"")";`);
    expect(text).toContain(`;"Café ""Le; Zinc""\nsuite";`);
  });

  it("lists the recurring rules with their status, and the goals with their movements", async () => {
    const rule = {
      type: "expense",
      category: "logement",
      amountCents: 90000,
      frequency: "monthly"
    };
    await post("recurring-rules", { ...rule, startDate: "2027-01-05", note: "Loyer" });
    await post("recurring-rules", { ...rule, startDate: "2026-12-01", endDate: "2026-12-02" });
    const paused = await post("recurring-rules", { ...rule, startDate: "2027-01-06" });
    await agent
      .patch(`${base}/recurring-rules/${paused.id}/active`)
      .send({ active: false, version: 1 })
      .expect(200);
    const rules = await download("recurring-rules");
    expect(rules).toContain('Dépense;Logement;"900,00";Loyer;Tous les mois;2027-01-05;;Active');
    expect(rules).toContain(
      'Dépense;Logement;"900,00";;Tous les mois;2026-12-01;2026-12-02;Terminée'
    );
    expect(rules).toContain('Dépense;Logement;"900,00";;Tous les mois;2027-01-06;;Désactivée');

    await post("savings-goals", { name: "Libre" });
    const goal = await post("savings-goals", {
      name: "Vacances",
      targetAmountCents: 100000,
      targetDate: "2027-07-01"
    });
    for (const [type, amountCents, version] of [
      ["contribution", 5000, 1],
      ["withdrawal", 2000, 2]
    ]) {
      await post(`savings-goals/${goal.id}/entries`, {
        type,
        amountCents,
        date: "2026-12-10",
        version
      });
    }
    const goals = await download("savings-goals");
    expect(goals).toHaveLength(4);
    expect(goals).toContain('Libre;;;"0,00";;;;');
    expect(goals).toContain('Vacances;"1000,00";2027-07-01;"30,00";2026-12-10;Versement;"50,00";');
    expect(goals).toContain('Vacances;"1000,00";2027-07-01;"30,00";2026-12-10;Retrait;"20,00";');
  });

  it("can be imported back in another foyer, in any language, without losing anything", async () => {
    await post("savings-goals", { name: "Vacances" });
    const [goal] = (await agent.get(`${base}/savings-goals`)).body;
    await agent
      .patch(`${base}/savings-goals/${goal.id}/default`)
      .send({ isDefault: true, version: 1 });
    const expenses = ["logement", "sante", "abonnements", "shopping", "epargne", "autre"];
    for (const [index, category] of expenses.entries()) {
      const note = category === "sante" ? "-20 %; « soldes »" : undefined;
      await spend(note, `2026-12-0${index + 1}`, category);
    }
    for (const category of ["salaire", "autres_revenus"]) {
      await post("transactions", {
        type: "income",
        category,
        amountCents: category.length,
        date: "2026-12-11"
      });
    }
    const read = async (url: string) =>
      (await agent.get(`${url}/transactions`).expect(200)).body
        .map((t: Record<string, unknown>) =>
          [t.type, t.category, t.amountCents, t.date, t.note, t.linkedGoalEntryId !== null].join(
            "|"
          )
        )
        .sort();
    const original = await read(base);
    expect(original).toHaveLength(8);

    for (const language of LANGUAGES) {
      const csv = `\ufeff${(await download("transactions", {}, language)).join("\r\n")}`;
      const copy = `/api/foyers/${(await createFoyerAs(agent, language)).id}`;
      const { body: batch } = await agent
        .post(`${copy}/imports/confirm`)
        .send({ fileName: "finea.csv", csv })
        .expect(201);
      expect([language, batch.problemCount, batch.duplicateCount]).toEqual([language, 0, 0]);
      expect(await read(copy)).toEqual(original);
      expect((await agent.get(`${copy}/savings-goals`)).body[0].savedAmountCents).toBe(123456);

      const template = `\ufeff${(await download("template", {}, language)).join("\r\n")}`;
      const { body: preview } = await agent
        .post(`${copy}/imports/preview`)
        .send({ fileName: "modele.csv", csv: template })
        .expect(200);
      expect(preview).toMatchObject({ importCount: 3, problems: [], duplicates: [] });
      // A member administers 5 households at most (045).
      await agent.delete(copy).expect(204);
    }
  });

  it("is refused outside the foyer", async () => {
    const outsider = request.agent(app);
    await signInWithGoogle(outsider, "b@example.com");
    for (const kind of ["transactions", "recurring-rules", "savings-goals", "template"]) {
      await outsider.get(`${base}/exports/${kind}`).expect(403);
    }
    await agent.get(`${base}/exports/autre`).expect(400);
  });
});
