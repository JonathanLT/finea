import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CategorySettings from "../../src/components/CategorySettings.js";
import { categoriesApi } from "../../src/services/categoriesApi.js";
import {
  CATEGORIES_BY_TYPE,
  CATEGORY_LABELS,
  categoryOptions,
  setCategories
} from "../../src/services/transactionsApi.js";

const reload = vi.fn(async () => {});
const categories = [
  { id: "c1", type: "expense" as const, name: "Enfants", archived: false },
  { id: "c2", type: "expense" as const, name: "Travaux", archived: true }
];
vi.mock("../../src/components/AppLayout.js", () => ({
  useFoyer: () => ({ foyer: { id: "f1", categories }, reload })
}));

describe("CategorySettings (032)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists the foyer's categories, without the deleted ones, and adds one", async () => {
    const create = vi.spyOn(categoriesApi, "create").mockResolvedValue();
    render(<CategorySettings />);
    expect(screen.getByText("Enfants")).toBeInTheDocument();
    expect(screen.queryByText("Travaux")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Nouvelle catégorie"), {
      target: { value: " Loyers perçus " }
    });
    fireEvent.change(screen.getByLabelText("Type"), { target: { value: "income" } });
    fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));
    expect(create).toHaveBeenCalledWith("f1", "Loyers perçus", "income");
    await waitFor(() => expect(reload).toHaveBeenCalled());
    expect(screen.getByLabelText("Nouvelle catégorie")).toHaveValue("");
  });

  it("asks before deleting one", async () => {
    const remove = vi.spyOn(categoriesApi, "remove").mockResolvedValue();
    render(<CategorySettings />);
    fireEvent.click(screen.getByRole("button", { name: "Supprimer Enfants" }));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Supprimer", hidden: true }));
    expect(remove).toHaveBeenCalledWith("f1", "c1");
  });
});

describe("setCategories", () => {
  it("offers the active ones before the last of the app, and keeps the name of the others", () => {
    setCategories(categories);
    expect(CATEGORIES_BY_TYPE.expense.slice(-2)).toEqual(["c1", "autre"]);
    expect(CATEGORY_LABELS.c2).toBe("Travaux");
    expect(categoryOptions("expense", "c2").at(-1)).toBe("c2");
    setCategories([]);
    expect(CATEGORIES_BY_TYPE.expense).not.toContain("c1");
  });
});
