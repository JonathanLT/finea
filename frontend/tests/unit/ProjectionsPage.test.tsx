import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ProjectionsPage from "../../src/pages/ProjectionsPage.js";
import {
  dashboardApi,
  type DailyProjection,
  type MonthlyOverview
} from "../../src/services/dashboardApi.js";

vi.mock("../../src/components/AppLayout.js", () => ({
  useFoyer: () => ({ foyer: { id: "foyer-1", name: "Dupont" }, me: { id: "u1" }, members: [] })
}));

const overview = (given: Partial<MonthlyOverview>): MonthlyOverview => ({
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
async function open(...range: MonthlyOverview[]) {
  vi.spyOn(dashboardApi, "getRange").mockResolvedValue(range);
  render(
    <MemoryRouter>
      <ProjectionsPage />
    </MemoryRouter>
  );
  const heading = await screen.findByRole("heading", { name: "Comment ce solde est calculé" });
  return within(heading.closest("section")!);
}
/** 1 234,56 € → 123456 */
const cents = (text: string | null) =>
  Number(
    text!
      .replace(/[^\d,−-]/g, "")
      .replace("−", "-")
      .replace(",", "")
  );

const dailyWith = (amountCents: number): DailyProjection => ({
  lowPoint: { date: "2026-12-27", amountCents, projected: true },
  days: [{ date: "2026-12-27", balanceCents: amountCents, estimatedCents: 0, movements: [] }]
});

// What an older offline copy gives.
beforeEach(() => void vi.spyOn(dashboardApi, "daily").mockRejectedValue(new Error()));
afterEach(() => vi.restoreAllMocks());

const growing = overview({
  endOfMonthBalanceCents: 150000,
  everydaySpending: [
    { category: "alimentation", source: "budget", referenceCents: 1, estimatedCents: 1 }
  ]
});

it("reassures without the daily balance, and shows it when there is one (047)", async () => {
  await open(growing);
  expect(screen.getByText(/bonne trajectoire/)).toBeInTheDocument();
  expect(screen.queryByText("Votre solde jour par jour")).not.toBeInTheDocument();
});

it("still shows the days when the page stayed open until the next one (047)", async () => {
  const day = (date: string) => ({ date, balanceCents: 1, estimatedCents: 0, movements: [] });
  const lowPoint = { date: "2026-12-28", amountCents: 1, projected: true };
  vi.mocked(dashboardApi.daily)
    .mockResolvedValueOnce({ lowPoint, days: [day("2026-12-27"), day("2026-12-28")] })
    .mockResolvedValue({ lowPoint, days: [day("2026-12-28")] });
  await open(growing);
  expect(screen.getByRole("slider")).toHaveValue("1");
  fireEvent.click(screen.getByRole("button", { name: /^3/ }));
  await waitFor(() => expect(screen.getByRole("slider")).toHaveValue("0"));
});

it("does not reassure when the balance dips below the threshold first (047 FR-011)", async () => {
  vi.mocked(dashboardApi.daily).mockResolvedValue(dailyWith(-26000));
  await open(growing);
  expect(screen.getByRole("region", { name: "Votre solde jour par jour" })).toBeInTheDocument();
  expect(screen.queryByText(/bonne trajectoire/)).not.toBeInTheDocument();
  expect(screen.getByText(/son point bas est de/)).toHaveTextContent("-260,00 € le 27 décembre");
});

it("shows lines that add up to the balance, and where each estimate comes from", async () => {
  const card = await open(
    overview({
      endOfMonthBalanceCents: 100000 - 90000 - 4210,
      everydaySpending: [
        {
          category: "alimentation",
          source: "history",
          referenceCents: 60000,
          estimatedCents: 4210
        },
        { category: "loisirs", source: "budget", referenceCents: 5000, estimatedCents: 0 }
      ]
    })
  );
  const [current, planned, everyday, total] = card
    .getAllByRole("definition")
    .map((dd) => cents(dd.textContent));
  expect([current, planned, everyday, total]).toEqual([100000, -90000, -4210, 5790]);
  expect(card.getByText(/Sans les dépenses courantes/)).toHaveTextContent("100,00");
  expect(card.getByText(/d'après vos derniers mois/)).toHaveTextContent("600,00");
  expect(card.getByText(/votre budget/)).toHaveTextContent("50,00");
});

it("says that only planned movements count when nothing can be estimated", async () => {
  const card = await open(overview({}));
  expect(card.getByText("Seuls les mouvements déjà prévus sont comptés.")).toBeInTheDocument();
  expect(card.getByRole("link", { name: "Ajuster mes budgets" })).toHaveAttribute(
    "href",
    "/foyers/foyer-1/budgets"
  );
  expect(screen.getByText(/votre solde ne bouge pas/)).toBeInTheDocument();
});

it("does not reassure while this month ends below zero", async () => {
  const food = { category: "alimentation", source: "budget", referenceCents: 1, estimatedCents: 1 };
  const everydaySpending = [food] as MonthlyOverview["everydaySpending"];
  await open(
    overview({ currentBalanceCents: -50000, endOfMonthBalanceCents: -60000, everydaySpending }),
    overview({
      month: "2027-01",
      currentBalanceCents: -50000,
      endOfMonthBalanceCents: 10000,
      everydaySpending
    })
  );
  expect(screen.queryByText(/bonne trajectoire/)).not.toBeInTheDocument();
  expect(screen.getByText(/ce mois-ci devrait finir en négatif/)).toBeInTheDocument();
});
