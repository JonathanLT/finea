import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TransactionForm from "../../src/components/TransactionForm.js";
import { setAccounts } from "../../src/services/accountsApi.js";
import { transactionsApi, type TransactionInput } from "../../src/services/transactionsApi.js";

vi.mock("../../src/components/AppLayout.js", () => ({
  useFoyer: () => ({ foyer: { id: "f1" } })
}));

const onSubmit = vi.fn(async (_input: TransactionInput) => {});
const open = () =>
  render(<TransactionForm recurrence="never" onSubmit={onSubmit} onCancel={vi.fn()} />);
const submit = async () => {
  fireEvent.change(screen.getByLabelText(/Montant/), { target: { value: "200" } });
  fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  return onSubmit.mock.calls[0][0];
};

describe("TransactionForm (033)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(transactionsApi, "labels").mockResolvedValue([]);
  });
  afterEach(() => setAccounts([]));

  it("says nothing of accounts to a foyer that has only one", async () => {
    open();
    expect(screen.queryByLabelText("Virement")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Compte")).not.toBeInTheDocument();
    expect(await submit()).not.toHaveProperty("accountId");
  });

  it("records a transfer, which a savings account can only take part in", async () => {
    setAccounts([
      { id: "s", name: "Livret", kind: "savings", openingBalanceCents: 0, archived: false },
      { id: "c", name: "Joint", kind: "current", openingBalanceCents: 0, archived: false }
    ]);
    open();
    const names = (label: string) =>
      [...(screen.getByLabelText(label) as HTMLSelectElement).options].map((o) => o.text);
    expect(names("Compte")).toEqual(["Compte principal", "Joint"]);

    fireEvent.click(screen.getByLabelText("Virement"));
    expect(names("Vers")).toEqual(["Compte principal", "Livret", "Joint"]);
    fireEvent.change(screen.getByLabelText("Depuis"), { target: { value: "c" } });
    expect(await submit()).toMatchObject({
      type: "transfer",
      category: "virement",
      amountCents: 20000,
      accountId: "c",
      toAccountId: "s"
    });
  });
});
