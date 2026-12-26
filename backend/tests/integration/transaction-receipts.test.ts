import request, { type Agent } from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { createFoyerAs, resetDb, signInWithGoogle } from "../helpers.js";

const app = createApp();
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
const PDF = Buffer.from("%PDF-1.7\n%âãÏÓ\n", "latin1");

async function setup() {
  const agent = request.agent(app);
  await signInWithGoogle(agent, "a@example.com");
  const foyer = await createFoyerAs(agent, "Dupont");
  const tx = await agent
    .post(`/api/foyers/${foyer.id}/transactions`)
    .send({ type: "expense", category: "sante", amountCents: 2500, date: "2026-12-10" })
    .expect(201);
  const list = `/api/foyers/${foyer.id}/transactions`;
  return { agent, foyerId: foyer.id, list, tx: tx.body, path: `${list}/${tx.body.id}/receipt` };
}

const put = (agent: Agent, path: string, name: string, type: string, data: Buffer) =>
  agent.put(path).query({ name }).set("Content-Type", type).send(data);

describe("015-transaction-receipts", () => {
  beforeEach(resetDb);

  it("attaches, shows, replaces and deletes a receipt, and logs who did it", async () => {
    const { agent, foyerId, list, path, tx } = await setup();
    expect(tx.receipt).toBeNull();

    await put(agent, path, "reçu d'été.png", "image/png", PNG).expect(204);
    const shown = (await agent.get(list).expect(200)).body[0];
    expect(shown.receipt).toMatchObject({ fileName: "reçu d'été.png", contentType: "image/png" });
    // The transaction itself has not changed: an edit started earlier must not be refused.
    expect(shown.version).toBe(tx.version);

    const file = await agent.get(path).buffer(true).expect(200).expect("Content-Type", "image/png");
    expect(Buffer.compare(file.body, PNG)).toBe(0);
    expect(file.headers["content-disposition"]).toBe(
      "inline; filename*=UTF-8''re%C3%A7u%20d%27%C3%A9t%C3%A9.png"
    );
    expect(file.headers["cache-control"]).toBe("no-store");

    // Its type comes from its content, whatever the browser says.
    await put(agent, path, "facture.pdf", "application/octet-stream", PDF).expect(204);
    await agent.get(path).expect(200).expect("Content-Type", "application/pdf");
    expect(await prisma.receipt.count()).toBe(1);

    await agent.delete(path).expect(204);
    await agent.get(path).expect(404);
    await agent.delete(path).expect(404);

    const activity = await agent.get(`/api/foyers/${foyerId}/activity`).expect(200);
    expect(
      activity.body.entries
        .filter((e: { subject: string }) => e.subject === "receipt")
        .map((e: { action: string }) => e.action)
    ).toEqual(["deleted", "updated", "created"]);
  });

  it("refuses other types and files over 10 MB, and keeps the current receipt (SC-002)", async () => {
    const { agent, path } = await setup();
    await put(agent, path, "a.png", "image/png", PNG).expect(204);

    const page = await put(agent, path, "a.png", "image/png", Buffer.from("<html>")).expect(400);
    expect(page.body.message).toMatch(/JPEG ou PNG, ou un PDF/);
    await agent.put(path).query({ name: "a.json" }).send({ a: 1 }).expect(400);
    await agent.put(path).query({ name: "vide.pdf" }).expect(400);
    await put(agent, path, "", "image/png", PNG).expect(400);

    const limit = 10 * 1024 * 1024;
    const heavy = await put(agent, path, "b.pdf", "application/pdf", Buffer.alloc(limit + 1));
    expect([heavy.status, heavy.body.message]).toEqual([
      413,
      "Ce fichier dépasse la taille maximale autorisée de 10 Mo."
    ]);
    await agent.get(path).expect(200).expect("Content-Type", "image/png");

    const largest = Buffer.concat([PDF, Buffer.alloc(limit - PDF.length)]);
    await put(agent, path, "b.pdf", "application/pdf", largest).expect(204);
  });

  it("deletes the receipt with its transaction (FR-007)", async () => {
    const { agent, list, path, tx } = await setup();
    await put(agent, path, "a.pdf", "application/pdf", PDF).expect(204);
    await agent.delete(`${list}/${tx.id}?version=${tx.version}`).expect(204);
    expect(await prisma.receipt.count()).toBe(0);
  });

  it("is closed to anyone outside the foyer (FR-008)", async () => {
    const { agent, path } = await setup();
    await put(agent, path, "a.pdf", "application/pdf", PDF).expect(204);

    const stranger = request.agent(app);
    await signInWithGoogle(stranger, "b@example.com");
    const own = await createFoyerAs(stranger, "Martin");
    // Neither through that foyer, nor through their own.
    for (const url of [path, path.replace(/foyers\/[^/]+/, `foyers/${own.id}`)]) {
      const status = url === path ? 403 : 404;
      await stranger.get(url).expect(status);
      await put(stranger, url, "b.pdf", "application/pdf", PDF).expect(status);
      await stranger.delete(url).expect(status);
    }
    await request(app).get(path).expect(401);
    expect(await prisma.receipt.count()).toBe(1);
  });
});
