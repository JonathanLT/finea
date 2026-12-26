import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AnalysesPage from "../../src/pages/AnalysesPage.js";
import { ApiError } from "../../src/services/apiClient.js";
import { dashboardApi } from "../../src/services/dashboardApi.js";
import { context, members } from "../fixtures.js";

vi.mock("../../src/components/AppLayout.js", async () => {
  const { context } = await import("../fixtures.js");
  return { useFoyer: () => context };
});

const open = () =>
  render(
    <MemoryRouter>
      <AnalysesPage />
    </MemoryRouter>
  );

describe("AnalysesPage", () => {
  beforeEach(() => {
    vi.spyOn(dashboardApi, "monthlyTotals").mockResolvedValue([
      {
        month: "2026-12",
        isPastMonth: false,
        recordedIncomeCents: 5000,
        recordedExpenseCents: 4000
      }
    ]);
    vi.spyOn(dashboardApi, "expensesByCategory").mockResolvedValue([
      { category: "alimentation", amountCents: 3000 },
      { category: "loisirs", amountCents: 1000 }
    ]);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    context.members = members;
  });

  it("says where the money goes", async () => {
    open();
    expect(await screen.findByText(/Alimentation représente 75 % de vos dépenses/)).toBeVisible();
    expect(
      screen.getByRole("button", { name: /décembre 2026.*50,00.*de revenus, 40,00/i })
    ).toBeInTheDocument();
  });

  it("narrows everything down to one member, links included (035)", async () => {
    open();
    fireEvent.change(await screen.findByLabelText("Enregistré par"), { target: { value: "bob" } });
    expect(await screen.findByText(/75 % des dépenses enregistrées par Bob/)).toBeVisible();
    await waitFor(() =>
      expect(vi.mocked(dashboardApi.monthlyTotals).mock.lastCall?.[3]).toBe("bob")
    );
    expect(vi.mocked(dashboardApi.expensesByCategory).mock.lastCall?.[3]).toBe("bob");
    for (const link of [
      screen.getByRole("link", { name: /Voir le détail/ }),
      screen.getByRole("link", { name: /^Loisirs/ })
    ]) {
      expect(link).toHaveAttribute("href", expect.stringContaining("member=bob"));
    }
  });

  it("offers no choice to a single member, and says why it has nothing to show", async () => {
    context.members = members.slice(0, 1);
    vi.mocked(dashboardApi.monthlyTotals).mockRejectedValue(new ApiError(500, "Panne"));
    open();
    expect(await screen.findByRole("alert")).toHaveTextContent("Panne");
    expect(screen.queryByLabelText("Enregistré par")).not.toBeInTheDocument();
  });
});
