import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../src/services/apiClient.js";

const answer = (status: number, retryAfter?: string) =>
  new Response(JSON.stringify({ message: "Trop de demandes" }), {
    status,
    headers: retryAfter ? { "Retry-After": retryAfter } : {}
  });

describe("apiClient, when the server asks to wait (045)", () => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", fetch.mockReset());
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("sends the same request again after the time asked for", async () => {
    fetch.mockResolvedValueOnce(answer(429, "40")).mockResolvedValueOnce(answer(200));
    const sent = apiClient.post("/x", { a: 1 });
    await vi.advanceTimersByTimeAsync(39_000);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(sent).resolves.toBeDefined();
    expect(fetch.mock.calls[1]).toEqual(fetch.mock.calls[0]);
  });

  it("gives up after three times", async () => {
    fetch.mockImplementation(async () => answer(429, "10"));
    const sent = expect(apiClient.get("/x")).rejects.toThrow("Trop de demandes");
    await vi.advanceTimersByTimeAsync(30_000);
    await sent;
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it.each([undefined, "900"])("does not wait for a longer limit (%s)", async (retryAfter) => {
    fetch.mockImplementation(async () => answer(429, retryAfter));
    await expect(apiClient.get("/x")).rejects.toThrow("Trop de demandes");
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
