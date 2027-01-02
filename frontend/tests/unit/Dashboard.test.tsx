import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Dashboard from "../../src/pages/Dashboard.js";
import { setAccounts } from "../../src/services/accountsApi.js";
import { activityApi } from "../../src/services/activityApi.js";
import { alertsApi } from "../../src/services/alertsApi.js";
import { ApiError } from "../../src/services/apiClient.js";
import { budgetsApi } from "../../src/services/budgetsApi.js";
import { dashboardApi } from "../../src/services/dashboardApi.js";
import { recurringRulesApi } from "../../src/services/recurringRulesApi.js";
import { transactionsApi, type Transaction } from "../../src/services/transactionsApi.js";
import { overview } from "../fixtures.js";

vi.mock("../../src/components/AppLayout.js", async () => {
  const { context } = await import("../fixtures.js");
  return { useFoyer: () => context };
});

const latest = {
  id: "t1",
  type: "expense",
  category: "alimentation",
  amountCents: 4550,
  date: "2026-12-14",
  note: "Marché"
} as Transaction;

const open = () =>
  render(
    <MemoryRouter>
      <Dashboard />
    </MemoryRouter>
  );
const card = (label: string) => within(screen.getByText(label).closest(".card")!);

describe("Dashboard", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-15T12:00:00Z") });
    vi.spyOn(dashboardApi, "getRange").mockResolvedValue([
      overview({ month: "2026-11", isPastMonth: true, endOfMonthBalanceCents: 90000 }),
      overview({
        recordedIncomeCents: 250000,
        recordedExpenseCents: 123456,
        endOfMonthBalanceCents: 80000,
        upcomingOccurrences: [
          {
            recurringRuleId: "r1",
            date: "2026-12-28",
            type: "expense",
            category: "logement",
            amountCents: 20000
          }
        ]
      })
    ]);
    vi.spyOn(transactionsApi, "count").mockResolvedValue({
      count: 2,
      incomeCents: 250000,
      expenseCents: 100000
    });
    vi.spyOn(transactionsApi, "list").mockResolvedValue([latest]);
    vi.spyOn(dashboardApi, "expensesByCategory").mockResolvedValue([
      { category: "alimentation", amountCents: 123456 }
    ]);
    vi.spyOn(budgetsApi, "list").mockResolvedValue([
      { category: "alimentation", budgetCents: 150000, spentCents: 123456 }
    ]);
    vi.spyOn(recurringRulesApi, "list").mockResolvedValue([]);
    vi.spyOn(alertsApi, "get").mockResolvedValue({ alerts: [], upcoming: [] });
    vi.spyOn(activityApi, "list").mockResolvedValue({ entries: [], hasMore: false });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    setAccounts([]);
  });

  it("shows the balance, the month's totals and what is only estimated", async () => {
    open();
    await screen.findByText("Solde actuel");
    expect(screen.getByRole("heading", { name: /Bonjour Alice/ })).toBeInTheDocument();
    expect(card("Solde actuel").getByText("1 000,00 €")).toBeInTheDocument();
    expect(card("Revenus du mois").getByText("2 500,00 €")).toBeInTheDocument();
    expect(card("Dépenses du mois").getByText("1 234,56 €")).toBeInTheDocument();
    expect(card("Solde prévisionnel").getByText("800,00 €")).toBeInTheDocument();
    expect(card("Solde prévisionnel").getByText("estimés")).toBeInTheDocument();
    expect(card("Dernières transactions").getByText("-45,50 €")).toBeInTheDocument();
    expect(card("Prochaines échéances").getByText("-200,00 €")).toBeInTheDocument();
    expect(screen.queryByText("Vos comptes")).not.toBeInTheDocument();
  });

  it("puts today's balance on the chart, on its day", async () => {
    open();
    // The line goes from 900 € to 800 €, and is just before halfway on the 15th of 31 days.
    const today = await screen.findByRole("button", {
      name: /Aujourd'hui\s:\s1\s000,00\s€,\sau-dessus\sde\sla\sprojection\s\(85\d,\d\d\s€\)/
    });
    expect(parseFloat(today.style.left)).toBeCloseTo((15 / 31) * 100);
  });

  it("leaves today out of a chart of past months", async () => {
    vi.mocked(dashboardApi.getRange).mockResolvedValue([
      overview({ month: "2026-10", isPastMonth: true }),
      overview({ month: "2026-11", isPastMonth: true })
    ]);
    open();
    await screen.findByText("Solde actuel");
    expect(screen.queryByRole("button", { name: /^Aujourd'hui/ })).not.toBeInTheDocument();
  });

  it("shows each account once there are several, and says when a month cannot end well", async () => {
    setAccounts([
      { id: "s", name: "Livret", kind: "savings", openingBalanceCents: 0, archived: false }
    ]);
    vi.mocked(dashboardApi.getRange).mockResolvedValue([
      overview({ month: "2026-11", isPastMonth: true }),
      overview({
        accounts: [
          { id: null, balanceCents: 100000 },
          { id: "s", balanceCents: 500000 }
        ]
      })
    ]);
    vi.mocked(alertsApi.get).mockResolvedValue({
      alerts: [{ key: "a", severity: "danger", label: "Le solde passerait sous zéro." }],
      upcoming: []
    });
    open();
    const accounts = within(await screen.findByRole("region", { name: "Vos comptes" }));
    expect(accounts.getByText("Livret").closest("li")).toHaveTextContent("5 000,00 €");
    expect(screen.getByText("Le solde passerait sous zéro.")).toBeInTheDocument();
    expect(screen.queryByText(/sur la bonne voie/)).not.toBeInTheDocument();
  });

  it("shows the low point of the current month, and does not reassure below the threshold (047)", async () => {
    const lowPoint = { date: "2026-12-27", amountCents: -26000, projected: true };
    const of = (given: object) =>
      vi.mocked(alertsApi.get).mockResolvedValue({
        alerts: [],
        upcoming: [],
        lowPoint: { ...lowPoint, belowThreshold: false, ...given }
      });
    of({});
    const { unmount } = open();
    const link = await screen.findByRole("link", { name: /Point bas estimé/ });
    expect(link).toHaveTextContent("-260,00 € le 27 décembre 2026");
    expect(link).toHaveAttribute("href", "/foyers/f1/projections#daily");
    expect(screen.getByText(/sur la bonne voie/)).toBeInTheDocument();
    unmount();

    of({ projected: false, belowThreshold: true });
    open();
    expect(await screen.findByRole("link", { name: /solde d'aujourd'hui/ })).toBeInTheDocument();
    expect(screen.queryByText(/sur la bonne voie/)).not.toBeInTheDocument();
  });

  it.each([
    ["another month", "2026-11", true],
    ["an older offline copy", "2026-12", false]
  ])("shows no low point for %s", async (_case, month, present) => {
    if (present) {
      vi.mocked(alertsApi.get).mockResolvedValue({
        alerts: [],
        upcoming: [],
        lowPoint: { date: "2026-12-27", amountCents: 1, projected: true, belowThreshold: false }
      });
    }
    vi.mocked(dashboardApi.getRange).mockResolvedValue([
      overview({ month: "2026-10", isPastMonth: true }),
      overview({ month })
    ]);
    open();
    await screen.findByText("Solde actuel");
    expect(screen.queryByText(/Point bas/)).not.toBeInTheDocument();
  });

  it("says why it has nothing to show", async () => {
    vi.mocked(dashboardApi.getRange).mockRejectedValue(new ApiError(500, "Panne"));
    open();
    expect(await screen.findByRole("alert")).toHaveTextContent("Panne");
  });
});
