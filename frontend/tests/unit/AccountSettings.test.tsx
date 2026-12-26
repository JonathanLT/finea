import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AccountSettings from "../../src/components/AccountSettings.js";
import { accountsApi, type Account } from "../../src/services/accountsApi.js";

const reload = vi.fn(async () => {});
const accounts: Account[] = [
  { id: "a1", name: "Compte joint", kind: "current", openingBalanceCents: 0, archived: false },
  { id: "a2", name: "Ancien livret", kind: "savings", openingBalanceCents: 0, archived: true }
];
vi.mock("../../src/components/AppLayout.js", () => ({
  useFoyer: () => ({ foyer: { id: "f1", accounts }, reload })
}));

describe("AccountSettings (033)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists the accounts, without the deleted ones, and adds one with its balance", async () => {
    const create = vi.spyOn(accountsApi, "create").mockResolvedValue();
    render(<AccountSettings />);
    expect(screen.getByText("Compte joint")).toBeInTheDocument();
    expect(screen.queryByText("Ancien livret")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Nouveau compte"), { target: { value: " Livret A " } });
    fireEvent.change(screen.getByLabelText("Type"), { target: { value: "savings" } });
    fireEvent.change(screen.getByLabelText(/Son solde aujourd'hui/), {
      target: { value: "1500.50" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Ajouter" }));
    expect(create).toHaveBeenCalledWith("f1", "Livret A", "savings", 150050);
    await waitFor(() => expect(reload).toHaveBeenCalled());
    expect(screen.getByLabelText("Nouveau compte")).toHaveValue("");
  });

  it("asks before deleting one, and says why it is refused", async () => {
    const remove = vi.spyOn(accountsApi, "remove").mockRejectedValue(new Error("Solde non nul"));
    render(<AccountSettings />);
    fireEvent.click(screen.getByRole("button", { name: "Supprimer Compte joint" }));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Supprimer", hidden: true }));
    expect(remove).toHaveBeenCalledWith("f1", "a1");
    expect(await screen.findByRole("alert", { hidden: true })).toBeInTheDocument();
  });
});
