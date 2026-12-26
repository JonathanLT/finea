import { beforeEach, vi } from "vitest";
import { rateLimitStores } from "../src/middleware/rateLimit.js";

vi.mock("../src/lib/emailSender.js", () => ({
  emailSender: {
    send: vi.fn().mockResolvedValue(undefined)
  }
}));

// Carries `state` through so a test can read it back off the redirect's Location header;
// treats `code` as a JSON-encoded GooglePayload instead of calling Google.
vi.mock("../src/lib/googleAuth.js", () => ({
  getGoogleAuthUrl: (state: string) => `https://fake-google.test/o/oauth2/auth?state=${state}`,
  exchangeGoogleCode: async (code: string) => JSON.parse(decodeURIComponent(code))
}));

beforeEach(() => {
  // The limits stay on, but no test inherits the requests of the previous ones.
  rateLimitStores.forEach((store) => void store.resetAll());
  // Tests write their dates in full: "today" stays put so that they keep passing next month.
  // Only the clock is faked: timers must keep running for the HTTP requests.
  vi.useFakeTimers({
    toFake: ["Date"],
    now: new Date("2026-12-25T12:00:00Z"),
    // It still moves: rows are sorted by the time they were created at.
    shouldAdvanceTime: true,
    advanceTimeDelta: 1
  });
});
