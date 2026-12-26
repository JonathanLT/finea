import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SavingsGoalsList from "../../src/pages/SavingsGoalsList.js";
import { ApiError } from "../../src/services/apiClient.js";
import { savingsGoalsApi, type SavingsGoal } from "../../src/services/savingsGoalsApi.js";

vi.mock("../../src/components/AppLayout.js", async () => {
  const { context } = await import("../fixtures.js");
  return { useFoyer: () => context };
});

const goal: SavingsGoal = {
  id: "g1",
  foyerId: "f1",
  createdByUserId: "alice",
  name: "Vacances",
  targetAmountCents: 200000,
  targetDate: null,
  savedAmountCents: 50000,
  progressPercent: 25,
  achieved: false,
  overdue: false,
  isDefault: true,
  version: 2,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z"
};

describe("SavingsGoalsList", () => {
  beforeEach(() => void vi.spyOn(savingsGoalsApi, "list").mockResolvedValue([goal]));
  afterEach(() => vi.restoreAllMocks());

  it("shows the progress of a goal and creates another", async () => {
    const create = vi.spyOn(savingsGoalsApi, "create").mockResolvedValue(goal);
    render(<SavingsGoalsList />);
    expect(await screen.findByText("500,00 € sur 2 000,00 € (25 %)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Nouvel objectif" }));
    fireEvent.change(await screen.findByLabelText("Nom de l'objectif"), {
      target: { value: "Travaux" }
    });
    fireEvent.change(screen.getByLabelText(/Montant cible/), { target: { value: "1500" } });
    fireEvent.click(screen.getByRole("button", { name: "Créer" }));
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith("f1", {
        name: "Travaux",
        targetAmountCents: 150000,
        targetDate: null
      })
    );
  });

  it("asks before deleting a goal", async () => {
    const remove = vi.spyOn(savingsGoalsApi, "remove").mockResolvedValue();
    render(<SavingsGoalsList />);
    const row = within((await screen.findByText("Vacances")).closest("li")!);
    fireEvent.click(row.getByText("Supprimer"));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(within(await row.findByRole("dialog")).getByText("Supprimer"));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("f1", "g1", 2));
  });

  it("says why it has nothing to show", async () => {
    vi.mocked(savingsGoalsApi.list).mockRejectedValue(new ApiError(500, "Panne"));
    render(<SavingsGoalsList />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Panne");
  });
});
