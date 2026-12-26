import { vi } from "vitest";
import type { AuthUser } from "../src/services/authApi.js";
import type { MonthlyOverview } from "../src/services/dashboardApi.js";
import type { Foyer, Member } from "../src/services/foyersApi.js";

export const me: AuthUser = {
  id: "alice",
  email: "alice@example.com",
  firstName: "Alice",
  lastName: "Dupont",
  pictureUrl: null,
  language: "fr",
  notifyUpcoming: true,
  notifyAlerts: true,
  notifyMonthly: false
};

export const foyer: Foyer = {
  id: "f1",
  name: "Famille Dupont",
  currency: "EUR",
  openingBalanceCents: 0,
  myRole: "admin"
};

const joined = { joinedAt: "2026-01-01T00:00:00.000Z" };
export const members: Member[] = [
  { userId: "alice", ...me, role: "admin", isMe: true, ...joined },
  {
    userId: "bob",
    email: "bob@example.com",
    firstName: "Bob",
    lastName: null,
    pictureUrl: null,
    role: "member",
    isMe: false,
    ...joined
  }
];

/** What the pages read from the layout; a test changes it before it renders. */
export const context = { me, foyer, members, reload: vi.fn(async () => {}) };

export const overview = (given: Partial<MonthlyOverview> = {}): MonthlyOverview => ({
  month: "2026-12",
  isPastMonth: false,
  currentBalanceCents: 100000,
  recordedIncomeCents: 0,
  recordedExpenseCents: 0,
  endOfMonthBalanceCents: 100000,
  endOfMonthBalanceIsProjected: true,
  upcomingOccurrences: [],
  everydaySpending: [],
  ...given
});
