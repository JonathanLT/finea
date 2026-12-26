import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();

/** Each row: "2026-12-05;CB CARREFOUR 04/12;-45,90". */
const statement = (...rows: string[]) => ["Compte 123", "Date;Libellé;Montant", ...rows].join("\n");

describe("Import of a bank statement (024)", () => {
  let agent: ReturnType<typeof request.agent>;
  let url: string;

  const preview = async (csv: string) =>
    (await agent.post(`${url}/imports/preview`).send({ fileName: "a.csv", csv }).expect(200)).body;
  const confirm = (csv: string, choices: object = {}) =>
    agent.post(`${url}/imports/confirm`).send({ fileName: "a.csv", csv, ...choices });
  const type = (transaction: object) =>
    agent
      .post(`${url}/transactions`)
      .send({ type: "expense", ...transaction })
      .expect(201);
  const transactions = async (): Promise<Record<string, unknown>[]> =>
    (await agent.get(`${url}/transactions`).expect(200)).body;

  beforeEach(async () => {
    await resetDb();
    agent = request.agent(app);
    await signInWithGoogle(agent, "a@example.com");
    url = `/api/foyers/${(await createFoyerAs(agent, "Dupont")).id}`;
  });

  it("reads an OFX file like a CSV one: known movements are left out, known labels sorted", async () => {
    await type({
      category: "alimentation",
      amountCents: 3010,
      date: "2026-11-11",
      note: "Courses"
    });
    await type({
      category: "alimentation",
      amountCents: 100,
      date: "2026-10-02",
      note: "Carrefour"
    });
    const operation = (day: string, amount: string) =>
      `<STMTTRN><DTPOSTED>${day}<TRNAMT>${amount}<NAME>CARREFOUR ${day.slice(6)}/11</STMTTRN>`;
    const ofx = `OFXHEADER:100\n<OFX><CURDEF>EUR${operation("20261112", "-30.10")}${operation("20261120", "-45.90")}</OFX>`;

    const { duplicates, labels, importCount } = await preview(ofx);
    expect(duplicates).toMatchObject([{ rowNumber: 1 }]);
    expect(labels).toMatchObject([
      { label: "CARREFOUR 20/11", category: "alimentation", count: 1 }
    ]);
    expect(importCount).toBe(1);
  });

  it("sorts each label once: the next statement already knows it", async () => {
    const november = statement(
      "2026-11-05;CB CARREFOUR 04/11;-45,90",
      "2026-11-12;CB CARREFOUR 11/11;-30,10",
      "2026-11-14;PRLV EDF;-64,00",
      "2026-11-28;VIR ACME;1850,00"
    );
    const first = await preview(november);
    expect(first).toMatchObject({ importCount: 4, duplicates: [], problems: [] });
    expect(first.labels).toMatchObject([
      { label: "VIR ACME", type: "income", category: "autres_revenus", count: 1 },
      { label: "CB CARREFOUR 04/11", category: "autre", count: 2, amountCents: 7600 },
      { label: "PRLV EDF", category: "autre", count: 1, amountCents: 6400 }
    ]);

    const [acme, carrefour] = first.labels;
    await confirm(november, { categories: { [carrefour.key]: "salaire" } }).expect(400);
    await confirm(november, {
      categories: { [carrefour.key]: "alimentation", [acme.key]: "salaire" }
    }).expect(201);
    expect((await transactions()).map((t) => [t.note, t.category])).toEqual([
      ["VIR ACME", "salaire"],
      ["PRLV EDF", "autre"],
      ["CB CARREFOUR 11/11", "alimentation"],
      ["CB CARREFOUR 04/11", "alimentation"]
    ]);

    const december = await preview(
      statement("2026-12-02;CB Carrefour 01/12;-80,00", "2026-12-03;CB SNCF;-19,00")
    );
    expect(december.labels).toMatchObject([
      { label: "CB SNCF", category: "autre" },
      { label: "CB Carrefour 01/12", category: "alimentation" }
    ]);
  });

  it("leaves out what the members already recorded, once each and the closest first", async () => {
    await type({ category: "logement", amountCents: 95000, date: "2026-12-05", note: "Loyer" });
    await type({ category: "loisirs", amountCents: 1000, date: "2026-12-08" });
    const csv = statement(
      "2026-12-07;PRLV AGENCE;-950,00",
      "2026-12-05;CB KIOSQUE;-10,00",
      "2026-12-09;CB CINEMA;-10,00",
      "2026-12-20;CB LIBRAIRIE;-10,00"
    );
    const result = await preview(csv);
    expect(result.duplicates).toEqual([
      {
        rowNumber: 1,
        reason:
          "«\u00a0PRLV AGENCE\u00a0», 950,00\u00a0€, est déjà enregistrée au 5 décembre sous «\u00a0Loyer\u00a0»."
      },
      {
        rowNumber: 3,
        reason:
          "«\u00a0CB CINEMA\u00a0», 10,00\u00a0€, est déjà enregistrée au 8 décembre sous «\u00a0Loisirs\u00a0»."
      }
    ]);
    expect(result.importCount).toBe(2);
  });

  it("leaves out what a recurring rule is about to record", async () => {
    await agent
      .post(`${url}/recurring-rules`)
      .send({
        type: "income",
        category: "salaire",
        amountCents: 185000,
        frequency: "monthly",
        startDate: "2026-12-28",
        note: "Salaire"
      })
      .expect(201);
    const result = await preview(
      statement("2026-12-24;VIR ACME;1850,00", "2026-12-23;VIR ACME;1850,00", "2026-12-23;X;-1")
    );
    expect(result.duplicates).toEqual([
      {
        rowNumber: 1,
        reason: expect.stringContaining("est déjà prévue au 28 décembre sous «\u00a0Salaire\u00a0»")
      }
    ]);
  });

  it("names what a recurring rule recorded over the same days and the statement does not hold", async () => {
    const rule = (note: string, amountCents: number, startDate: string) =>
      agent
        .post(`${url}/recurring-rules`)
        .send({
          type: "expense",
          category: "logement",
          amountCents,
          frequency: "monthly",
          startDate,
          note
        })
        .expect(201);
    await rule("Loyer", 95000, "2026-12-05");
    await rule("Énergie", 6400, "2026-12-12");
    await rule("Avant ce relevé", 1000, "2026-12-01");
    const { missingOccurrences, importCount } = await preview(
      statement(
        "2026-12-04;PRLV AGENCE;-950,00",
        "2026-12-13;PRLV EDF;-71,20",
        "2026-12-20;CB X;-1"
      )
    );
    expect(missingOccurrences).toMatchObject([
      { label: "Énergie", amountCents: 6400, date: "2026-12-12" }
    ]);
    expect(importCount).toBe(2);

    // Checked off by a member: the bank did take that amount.
    const [{ id }] = missingOccurrences;
    const { version } = (await transactions()).find((t) => t.id === id)!;
    await agent
      .patch(`${url}/transactions/${id}/verified`)
      .send({ verified: true, version })
      .expect(200);
    expect(
      (await preview(statement("2026-12-01;A;-1", "2026-12-20;B;-1"))).missingOccurrences
    ).toMatchObject([{ label: "Avant ce relevé" }, { label: "Loyer" }]);
  });

  it("adds two identical purchases, but nothing when the same statement comes back", async () => {
    const csv = statement("2026-12-05;TICKET BUS;-2,15", "2026-12-05;TICKET BUS;-2,15");
    await confirm(csv).expect(201);
    expect(await transactions()).toHaveLength(2);

    expect(await preview(csv)).toMatchObject({ importCount: 0, labels: [] });
    // The next statement starts two days later with the same fare: it is another ride.
    const next = await preview(statement("2026-12-07;TICKET BUS;-2,15"));
    expect(next.importCount).toBe(1);
  });

  it("verifies what the statement holds, when asked to: what it adds and what it confirms", async () => {
    await type({ category: "logement", amountCents: 95000, date: "2026-12-05", note: "Loyer" });
    await type({ category: "loisirs", amountCents: 1000, date: "2026-12-08", note: "Absent" });
    const verified = async () =>
      (await transactions()).filter((t) => t.verified).map((t) => t.note);
    const csv = statement("2026-12-07;PRLV AGENCE;-950,00", "2026-12-09;CB CINEMA;-12,00");
    expect(await preview(csv)).toMatchObject({ importCount: 1, verifiableCount: 2 });

    const { body: batch } = await confirm(csv, { verify: true }).expect(201);
    expect(await verified()).toEqual(["CB CINEMA", "Loyer"]);
    expect(await preview(csv)).toMatchObject({ importCount: 0, verifiableCount: 0 });
    // The import did it, not a member: undoing the import loses nobody's work.
    expect(batch.affected).toMatchObject({ editedCount: 0, verifiedCount: 0 });
    await agent.delete(`${url}/imports/${batch.id}`).expect(204);
    expect(await verified()).toEqual(["Loyer"]);

    // Neither without the member's agreement, nor from a file that a member prepared.
    await confirm(csv).expect(201);
    const prepared = "Date;Type;Catégorie;Montant;Libellé\n2026-12-10;Dépense;Loisirs;5,00;Jeu";
    expect((await preview(prepared)).verifiableCount).toBe(0);
    await confirm(prepared, { verify: true }).expect(201);
    expect(await verified()).toEqual(["Loyer"]);
  });

  it("carries a detected series on from its last due date, whatever the day the bank booked it", async () => {
    const csv = statement(
      // Every seventh day from December 1st, the last one a day early.
      ...["2026-12-01", "2026-12-08", "2026-12-15", "2026-12-21"].map(
        (day) => `${day};PRLV PISCINE;-9,00`
      ),
      ...["2026-02-10", "2026-03-10", "2026-04-10"].map((day) => `${day};PRLV SALLE;-29,90`)
    );
    expect((await preview(csv)).recurringGroups).toMatchObject([{ note: "PRLV PISCINE" }]);
    await confirm(csv).expect(201);
    // Nothing more by December 25: neither the 22nd again, nor a gym that stopped in April.
    expect(await transactions()).toHaveLength(7);
    expect((await agent.get(`${url}/recurring-rules`).expect(200)).body).toMatchObject([
      { note: "PRLV PISCINE", nextOccurrenceDate: "2026-12-29" }
    ]);
  });

  it("offers a recurring rule by label, once", async () => {
    const months = (...list: string[]) =>
      statement(...list.map((month) => `2026-${month}-05;PRLV NETFLIX REF ${month}26;-13,49`));
    const csv = months("10", "11", "12");
    const { recurringGroups, labels } = await preview(csv);
    expect(recurringGroups).toMatchObject([{ note: "PRLV NETFLIX REF", rowNumbers: [1, 2, 3] }]);

    await confirm(csv, { categories: { [labels[0].key]: "abonnements" } }).expect(201);
    expect((await agent.get(`${url}/recurring-rules`).expect(200)).body).toMatchObject([
      { note: "PRLV NETFLIX REF", category: "abonnements", amountCents: 1349, frequency: "monthly" }
    ]);
    expect(await preview(months("07", "08", "09"))).toMatchObject({
      importCount: 3,
      recurringGroups: []
    });
  });
});
