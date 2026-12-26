import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import ImportData from "../../src/pages/ImportData.js";
import { dashboardApi, type MonthlyOverview } from "../../src/services/dashboardApi.js";
import {
  importsApi,
  type ImportBatchDetail,
  type ImportPreview
} from "../../src/services/importsApi.js";

vi.mock("../../src/services/importsApi.js", () => ({
  importsApi: { list: vi.fn(), preview: vi.fn(), confirm: vi.fn() }
}));
vi.mock("../../src/services/dashboardApi.js", () => ({ dashboardApi: { get: vi.fn() } }));
vi.mock("../../src/components/AppLayout.js", () => ({
  useFoyer: () => ({
    foyer: { id: "foyer-1", myRole: "admin", openingBalanceCents: 0 },
    reload: vi.fn()
  })
}));

it("sends the categories chosen for the labels of a statement, then shows the new balance", async () => {
  vi.mocked(importsApi.list).mockResolvedValue([]);
  vi.mocked(importsApi.preview).mockResolvedValue({
    fileName: "releve.csv",
    totalRows: 3,
    importCount: 3,
    verifiableCount: 5,
    duplicates: [],
    missingOccurrences: [{ id: "t1", label: "Énergie", amountCents: 6400, date: "2026-12-12" }],
    problems: [],
    recurringGroups: [],
    goalMappings: [],
    labels: ["CB CARREFOUR", "PRLV EDF"].map((label, index) => ({
      key: `expense|${label}`,
      label,
      type: "expense",
      category: index === 0 ? "autre" : "logement",
      known: index === 1,
      count: 1,
      amountCents: 4590
    }))
  } as ImportPreview);
  vi.mocked(importsApi.confirm).mockResolvedValue({ importedCount: 3 } as ImportBatchDetail);
  vi.mocked(dashboardApi.get).mockResolvedValue({ currentBalanceCents: 9852 } as MonthlyOverview);

  const { container } = render(
    <MemoryRouter>
      <ImportData />
    </MemoryRouter>
  );
  fireEvent.change(container.querySelector("input[type=file]")!, {
    target: { files: [new File(["Date;Libellé;Montant"], "releve.csv")] }
  });

  fireEvent.change(await screen.findByLabelText("Catégorie de « CB CARREFOUR »"), {
    target: { value: "alimentation" }
  });
  expect(screen.getByText("1 libellé déjà classé")).toBeInTheDocument();
  // Leaving the preview would lose it: no link yet.
  expect(screen.getByText("Énergie, 64,00 €, 12 décembre 2026").tagName).toBe("LI");
  expect(screen.getByLabelText(/Marquer 5 transactions comme vérifiées/)).toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Confirmer l'import" }));

  expect(await screen.findByText(/Votre solde est maintenant de 98,52 €/)).toBeInTheDocument();
  expect(screen.getByText("5 transactions sont maintenant vérifiées.")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: /^Énergie, 64,00\s€, 12 décembre 2026$/ })
  ).toHaveAttribute("href", "/foyers/foyer-1/transactions?dateFrom=2026-12-12&dateTo=2026-12-12");
  expect(importsApi.confirm).toHaveBeenCalledWith("foyer-1", "releve.csv", "Date;Libellé;Montant", {
    accountId: null,
    declinedRecurringGroupKeys: [],
    categories: { "expense|CB CARREFOUR": "alimentation" },
    verify: true
  });
});

it("lets a statement that adds nothing verify what the members recorded", async () => {
  vi.mocked(importsApi.list).mockResolvedValue([]);
  vi.mocked(importsApi.preview).mockResolvedValue({
    fileName: "releve.csv",
    totalRows: 2,
    importCount: 0,
    verifiableCount: 2,
    duplicates: [],
    missingOccurrences: [],
    problems: [],
    recurringGroups: [],
    goalMappings: [],
    labels: []
  });
  const { container } = render(
    <MemoryRouter>
      <ImportData />
    </MemoryRouter>
  );
  fireEvent.change(container.querySelector("input[type=file]")!, {
    target: { files: [new File(["Date;Libellé;Montant"], "releve.csv")] }
  });
  const verify = await screen.findByLabelText(/Marquer 2 transactions comme vérifiées/);
  const confirm = screen.getByRole("button", { name: "Confirmer l'import" });
  expect(confirm).toBeEnabled();
  fireEvent.click(verify);
  expect(confirm).toBeDisabled();
});
