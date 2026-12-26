import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emailSender } from "../../src/lib/emailSender.js";
import { prisma } from "../../src/lib/prisma.js";
import { captureSignalement } from "../../src/modules/observability/signalements.service.js";
import { resetDb } from "../helpers.js";

describe("Email about a failure (031)", () => {
  const send = vi.mocked(emailSender.send);
  const fail = (
    severity: "erreur" | "financier" | "performance" = "erreur",
    operation = "GET /x"
  ) =>
    captureSignalement({
      severity,
      operation,
      detail: "Loyer de Camille : 800",
      errorType: "Error"
    });
  /** The email is not awaited by whoever records the incident. */
  const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

  beforeEach(async () => {
    await resetDb();
    send.mockReset().mockResolvedValue(undefined);
    vi.stubEnv("ALERT_EMAIL", "ops@example.com");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.unstubAllEnvs());

  it("leaves at once, then at most once a day for the same incident", async () => {
    await Promise.all([fail(), fail("financier", "dashboard")]);
    await fail();
    await settle();
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls.map(([to]) => to)).toEqual(["ops@example.com", "ops@example.com"]);

    vi.setSystemTime(new Date("2026-12-26T12:00:01Z"));
    await fail();
    await settle();
    expect(send).toHaveBeenCalledTimes(3);
    expect(send.mock.calls[2][1].body[1]).toContainEqual({ label: "Nombre de fois", value: "3" });
  });

  it("quotes no data, only the reference that finds it", async () => {
    const { id } = await fail();
    await settle();
    const email = JSON.stringify(send.mock.calls[0][1]);
    expect(email).toContain(id);
    expect(email).not.toContain("Camille");
  });

  it("tries again at the next error when the email could not leave, without a new incident", async () => {
    send.mockRejectedValueOnce(new Error("SMTP down"));
    await fail();
    await settle();
    await fail();
    await settle();
    expect(send).toHaveBeenCalledTimes(2);
    expect(await prisma.signalement.count()).toBe(1);
  });

  it("stays silent for a slow request, or without an address", async () => {
    await fail("performance");
    vi.stubEnv("ALERT_EMAIL", "");
    await fail();
    await settle();
    expect(send).not.toHaveBeenCalled();
  });
});
