import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BudgetsPage from "../../src/pages/BudgetsPage.js";
import { ApiError } from "../../src/services/apiClient.js";
import { budgetsApi } from "../../src/services/budgetsApi.js";
import { dashboardApi } from "../../src/services/dashboardApi.js";
import { overview } from "../fixtures.js";

vi.mock("../../src/components/AppLayout.js", async () => {
  const { context } = await import("../fixtures.js");
  return { useFoyer: () => context };
});

const open = (path = "/") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <BudgetsPage />
    </MemoryRouter>
  );

describe("BudgetsPage", () => {
  beforeEach(() => {
    vi.spyOn(budgetsApi, "list").mockResolvedValue([
      { category: "alimentation", budgetCents: 40000, spentCents: 10000 },
      { category: "loisirs", budgetCents: null, spentCents: 2500 }
    ]);
    vi.spyOn(dashboardApi, "get").mockResolvedValue(overview());
  });
  afterEach(() => vi.restoreAllMocks());

  it("shows what is left, and saves a new amount in cents", async () => {
    const set = vi.spyOn(budgetsApi, "set").mockResolvedValue();
    open();
    expect((await screen.findAllByText("Il reste 300,00 €")).length).toBeGreaterThan(0);
    expect(screen.getByText("25,00 € dépensés, sans budget défini")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Budget Loisirs.*Définir$/ }));
    fireEvent.change(await screen.findByLabelText(/Montant par mois/), {
      target: { value: "60.50" }
    });
    fireEvent.click(screen.getByLabelText(/^Reporter ce qui reste/));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(set).toHaveBeenCalledWith("f1", "loisirs", 6050, true));
  });

  it("only shows the budgets of a month that is over (037)", async () => {
    open("/?month=2020-01");
    expect(await screen.findByText(/garde les budgets qu'il avait/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Budget/ })).not.toBeInTheDocument();
  });

  it("says why it has nothing to show", async () => {
    vi.mocked(budgetsApi.list).mockRejectedValue(new ApiError(500, "Panne"));
    open();
    expect(await screen.findByRole("alert")).toHaveTextContent("Panne");
  });
});
