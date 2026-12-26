import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RecurringRulesList from "../../src/pages/RecurringRulesList.js";
import { ApiError } from "../../src/services/apiClient.js";
import { recurringRulesApi, type RecurringRule } from "../../src/services/recurringRulesApi.js";
import { transactionsApi } from "../../src/services/transactionsApi.js";

vi.mock("../../src/components/AppLayout.js", async () => {
  const { context } = await import("../fixtures.js");
  return { useFoyer: () => context };
});

const rent: RecurringRule = {
  id: "r1",
  foyerId: "f1",
  createdByUserId: "alice",
  accountId: null,
  toAccountId: null,
  type: "expense",
  category: "logement",
  amountCents: 80000,
  frequency: "monthly",
  startDate: "2026-01-05",
  endDate: null,
  note: "Loyer",
  active: true,
  nextOccurrenceDate: "2027-01-05",
  version: 3,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z"
};
const salary: RecurringRule = {
  ...rent,
  id: "r2",
  type: "income",
  category: "salaire",
  amountCents: 200000,
  note: "Salaire"
};

describe("RecurringRulesList", () => {
  beforeEach(() => {
    vi.spyOn(recurringRulesApi, "list").mockResolvedValue([rent, salary]);
    vi.spyOn(recurringRulesApi, "suggestions").mockResolvedValue([]);
    vi.spyOn(transactionsApi, "labels").mockResolvedValue([]);
  });
  afterEach(() => vi.restoreAllMocks());

  it("shows the rules and what they leave each month", async () => {
    render(<RecurringRulesList />);
    const averages = within(await screen.findByRole("region", { name: "En moyenne chaque mois" }));
    expect(averages.getAllByRole("definition").map((dd) => dd.textContent)).toEqual([
      expect.stringMatching(/^\+2\s000,00/),
      expect.stringMatching(/^-800,00/),
      expect.stringMatching(/^\+1\s200,00/)
    ]);
    expect(screen.getByText("Loyer").closest("li")).toHaveTextContent(
      "Prochaine échéance : 5 janvier 2027"
    );
  });

  it("deactivates a rule, and asks before deleting one", async () => {
    const setActive = vi.spyOn(recurringRulesApi, "setActive").mockResolvedValue(rent);
    const remove = vi.spyOn(recurringRulesApi, "remove").mockResolvedValue();
    render(<RecurringRulesList />);
    const row = within((await screen.findByText("Loyer")).closest("li")!);
    fireEvent.click(row.getByText("Désactiver"));
    expect(setActive).toHaveBeenCalledWith("f1", "r1", false, 3);

    fireEvent.click(row.getByText("Supprimer"));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(within(await row.findByRole("dialog")).getByText("Supprimer"));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("f1", "r1", 3));
  });

  it("skips the next occurrence, and puts back those skipped (036)", async () => {
    const skipped = { ...rent, skippedDates: ["2026-12-05"] };
    vi.mocked(recurringRulesApi.list).mockResolvedValue([skipped]);
    const skip = vi.spyOn(recurringRulesApi, "skip").mockResolvedValue(rent);
    const restore = vi
      .spyOn(recurringRulesApi, "restoreSkipped")
      .mockRejectedValue(new ApiError(409, "Modifiée entre-temps"));
    render(<RecurringRulesList />);
    const row = within((await screen.findByText("Loyer")).closest("li")!);
    expect(row.getByText("Échéance sautée : 5 décembre 2026")).toBeInTheDocument();
    fireEvent.click(row.getByText("Sauter la prochaine échéance"));
    expect(skip).toHaveBeenCalledWith("f1", "r1", "2027-01-05", 3);
    fireEvent.click(row.getByText("Rétablir l'échéance sautée"));
    expect(restore).toHaveBeenCalledWith("f1", "r1", 3);
    expect(await screen.findByRole("alert")).toHaveTextContent("Modifiée entre-temps");
  });

  it("says why it has nothing to show", async () => {
    vi.mocked(recurringRulesApi.list).mockRejectedValue(new ApiError(500, "Panne"));
    render(<RecurringRulesList />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Panne");
  });
});
