import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  pendingTransactions,
  recordTransaction,
  sendPending
} from "../../src/services/pendingTransactions.js";
import type { TransactionInput } from "../../src/services/transactionsApi.js";

const input: TransactionInput = {
  type: "expense",
  category: "loisirs",
  amountCents: 1200,
  date: "2026-12-25"
};
const answer = (status: number, body: unknown = {}) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));
const lost = () => Promise.reject(new TypeError("Failed to fetch"));

const fetchMock = vi.fn<typeof fetch>();
const sentIds = () =>
  fetchMock.mock.calls.map(([, options]) => JSON.parse(String(options?.body)).id);

beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(async () => {
  fetchMock.mockReset().mockImplementation(() => answer(201));
  await sendPending("me");
  await sendPending("other");
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

it("keeps an entry whose answer got lost, and sends it again under the same id", async () => {
  fetchMock.mockImplementationOnce(lost).mockImplementationOnce(lost);
  expect(await recordTransaction("me", "foyer", input)).toBe(false);
  expect(localStorage.getItem("finea-pending-transactions")).toContain("loisirs");
  expect(await sendPending("me")).toBe(0);
  expect(pendingTransactions.get()).toHaveLength(1);

  fetchMock.mockImplementationOnce(() => answer(201));
  expect(await sendPending("me")).toBe(1);
  expect(pendingTransactions.get()).toEqual([]);
  expect(new Set(sentIds()).size).toBe(1);
});

it("shows a refusal at once instead of keeping the entry", async () => {
  fetchMock.mockImplementationOnce(() => answer(400, { message: "Montant invalide" }));
  await expect(recordTransaction("me", "foyer", input)).rejects.toThrow("Montant invalide");
  expect(pendingTransactions.get()).toEqual([]);
});

it("never sends the entries of another member", async () => {
  fetchMock.mockImplementationOnce(lost);
  await recordTransaction("other", "foyer", input);
  fetchMock.mockClear();
  expect(await sendPending("me")).toBe(0);
  expect(fetchMock).not.toHaveBeenCalled();
});

it("keeps an entry refused later, with the reason, and goes on with the next one", async () => {
  fetchMock.mockImplementationOnce(lost).mockImplementationOnce(lost);
  await recordTransaction("me", "left", input);
  await recordTransaction("me", "foyer", input);
  fetchMock
    .mockImplementationOnce(() =>
      answer(403, { message: "Vous ne faites pas partie de ce foyer." })
    )
    .mockImplementationOnce(() => answer(201));
  expect(await sendPending("me")).toBe(1);
  expect(pendingTransactions.get()).toEqual([
    expect.objectContaining({ foyerId: "left", error: "Vous ne faites pas partie de ce foyer." })
  ]);

  // It is not tried again on its own: the member decides.
  fetchMock.mockClear();
  expect(await sendPending("me")).toBe(0);
  expect(fetchMock).not.toHaveBeenCalled();
  localStorage.clear();
});
