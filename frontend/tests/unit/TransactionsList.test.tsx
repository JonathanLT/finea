import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TransactionsList from "../../src/pages/TransactionsList.js";
import { transactionsApi, type Transaction } from "../../src/services/transactionsApi.js";
import { ApiError } from "../../src/services/apiClient.js";
import { isoDay } from "../../src/lib/dates.js";

vi.mock("../../src/services/transactionsApi.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/services/transactionsApi.js")>();
  return {
    ...actual,
    transactionsApi: {
      ...actual.transactionsApi,
      list: vi.fn(),
      count: vi.fn(),
      record: vi.fn(),
      setVerified: vi.fn(),
      update: vi.fn(),
      remove: vi.fn()
    }
  };
});

vi.mock("../../src/components/AppLayout.js", () => ({
  useFoyer: () => ({
    foyer: { id: "foyer-1", name: "Dupont" },
    me: { id: "user-1", email: "a@example.com" },
    members: [],
    reload: vi.fn()
  })
}));

const transaction: Transaction = {
  id: "t1",
  foyerId: "foyer-1",
  recordedByUserId: "user-1",
  accountId: null,
  toAccountId: null,
  type: "expense",
  category: "autre",
  amountCents: 1000,
  date: "2026-12-01",
  note: "Un achat",
  verified: false,
  version: 1,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  linkedGoalEntryId: null,
  receipt: null
};

afterEach(() => {
  vi.mocked(transactionsApi.list).mockReset();
  vi.mocked(transactionsApi.count).mockReset();
  vi.mocked(transactionsApi.record).mockReset();
  vi.mocked(transactionsApi.setVerified).mockReset();
  vi.mocked(transactionsApi.update).mockReset();
  vi.mocked(transactionsApi.remove).mockReset();
});

it("displays the filtered count and updates it after the viewing member's own action, with no manual reload", async () => {
  vi.mocked(transactionsApi.list).mockResolvedValue([transaction]);
  vi.mocked(transactionsApi.count)
    .mockResolvedValueOnce({ count: 5, incomeCents: 0, expenseCents: 1000 })
    .mockResolvedValueOnce({ count: 6, incomeCents: 0, expenseCents: 1000 });
  vi.mocked(transactionsApi.setVerified).mockResolvedValue({
    ...transaction,
    verified: true,
    version: 2
  });

  render(
    <MemoryRouter>
      <TransactionsList />
    </MemoryRouter>
  );

  expect(await screen.findByText("5 transactions")).toBeInTheDocument();

  fireEvent.click(screen.getByLabelText(/Actions pour Un achat/));
  fireEvent.click(screen.getByRole("button", { name: /Marquer comme vérifié/ }));

  await waitFor(() => expect(transactionsApi.setVerified).toHaveBeenCalled());
  expect(await screen.findByText("6 transactions")).toBeInTheDocument();
});

it("copies a transaction to today, then shows the list with it", async () => {
  vi.mocked(transactionsApi.list).mockResolvedValue([transaction]);
  vi.mocked(transactionsApi.count)
    .mockResolvedValueOnce({ count: 1, incomeCents: 0, expenseCents: 1000 })
    .mockResolvedValueOnce({ count: 2, incomeCents: 0, expenseCents: 2000 });
  vi.mocked(transactionsApi.record).mockResolvedValue(transaction);

  render(
    <MemoryRouter>
      <TransactionsList />
    </MemoryRouter>
  );

  expect(await screen.findByText(/Dépenses : 10,00/)).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText(/Actions pour Un achat/));
  fireEvent.click(screen.getByRole("button", { name: "Dupliquer" }));
  fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

  expect(await screen.findByText(/Dépenses : 20,00/)).toBeInTheDocument();
  expect(transactionsApi.record).toHaveBeenCalledWith(
    "foyer-1",
    expect.objectContaining({ note: "Un achat", amountCents: 1000, date: isoDay() })
  );
});

it("asks once for a page that fails, then waits for the member to try again", async () => {
  // The bottom of the list is always in view.
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private onChange: (entries: { isIntersecting: boolean }[]) => void) {}
      observe() {
        queueMicrotask(() => this.onChange([{ isIntersecting: true }]));
      }
      disconnect() {}
    }
  );
  const page = Array.from({ length: 51 }, (_, index) => ({ ...transaction, id: `t${index}` }));
  vi.mocked(transactionsApi.count).mockResolvedValue({
    count: 52,
    incomeCents: 0,
    expenseCents: 0
  });
  vi.mocked(transactionsApi.list)
    .mockResolvedValueOnce(page)
    .mockRejectedValue(new ApiError(0, "Hors connexion"));

  render(
    <MemoryRouter>
      <TransactionsList />
    </MemoryRouter>
  );

  expect(await screen.findByText("Hors connexion")).toBeInTheDocument();
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(transactionsApi.list).toHaveBeenCalledTimes(2);

  vi.mocked(transactionsApi.list).mockResolvedValueOnce([
    { ...transaction, note: "Le plus ancien" }
  ]);
  fireEvent.click(screen.getByRole("button", { name: "Charger plus" }));
  expect(await screen.findByText("Le plus ancien")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  vi.unstubAllGlobals();
});

it("keeps to one member and one account when the address asks for them (033, 035)", async () => {
  vi.mocked(transactionsApi.list).mockResolvedValue([]);
  vi.mocked(transactionsApi.count).mockResolvedValue({ count: 0, incomeCents: 0, expenseCents: 0 });
  render(
    <MemoryRouter initialEntries={["/?member=user-2&account=principal"]}>
      <TransactionsList />
    </MemoryRouter>
  );
  await waitFor(() => expect(transactionsApi.count).toHaveBeenCalled());
  const asked = expect.objectContaining({ member: "user-2", account: "principal" });
  expect(transactionsApi.list).toHaveBeenCalledWith("foyer-1", asked);
  expect(transactionsApi.count).toHaveBeenCalledWith("foyer-1", asked);
});

describe("actions on several transactions (043)", () => {
  const rows = [
    { ...transaction, id: "a", note: "Pain", version: 3 },
    { ...transaction, id: "b", note: "Lait", verified: true },
    { ...transaction, id: "c", note: "Café" }
  ];

  beforeEach(() => {
    vi.mocked(transactionsApi.list).mockResolvedValue(rows);
    vi.mocked(transactionsApi.count).mockResolvedValue({
      count: 3,
      incomeCents: 0,
      expenseCents: 3000
    });
  });

  async function startSelecting() {
    render(
      <MemoryRouter>
        <TransactionsList />
      </MemoryRouter>
    );
    fireEvent.click(await screen.findByRole("button", { name: "Sélectionner" }));
  }
  const tick = (name: string) => fireEvent.click(screen.getByRole("checkbox", { name }));
  const bar = () => within(screen.getByRole("group", { name: "Actions sur la sélection" }));
  const choose = (name: string) => fireEvent.click(bar().getByRole("button", { name }));

  it("verifies only the selected ones that are not yet, and keeps selected what fails", async () => {
    vi.mocked(transactionsApi.setVerified)
      .mockResolvedValueOnce(rows[0])
      .mockRejectedValueOnce(new ApiError(409, "Modifiée entre-temps"));
    await startSelecting();
    tick("Tout sélectionner");
    expect(await screen.findByText(/Sélection\s: 3/)).toBeInTheDocument();
    choose("Marquer comme vérifié");

    expect(await screen.findByText(/1 transaction n'a pas été traitée/)).toHaveTextContent(
      "Modifiée entre-temps"
    );
    expect(vi.mocked(transactionsApi.setVerified).mock.calls).toEqual([
      ["foyer-1", "a", true, 3],
      ["foyer-1", "c", true, 1]
    ]);
    expect(screen.getByRole("checkbox", { name: "Sélectionner Café" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Sélectionner Pain" })).not.toBeChecked();
    // Refreshed even so.
    await waitFor(() => expect(transactionsApi.list).toHaveBeenCalledTimes(2));
  });

  it("changes only the fields filled in, and only the selected transactions", async () => {
    vi.mocked(transactionsApi.update).mockResolvedValue(rows[0]);
    await startSelecting();
    tick("Sélectionner Pain");
    tick("Sélectionner Lait");
    choose("Modifier");
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByRole("button", { name: "Enregistrer" })).toBeDisabled();
    fireEvent.change(dialog.getByLabelText("Catégorie"), { target: { value: "alimentation" } });
    fireEvent.click(dialog.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() =>
      expect(vi.mocked(transactionsApi.update).mock.calls).toEqual([
        ["foyer-1", "a", { category: "alimentation" }, 3],
        ["foyer-1", "b", { category: "alimentation" }, 1]
      ])
    );
  });

  it("does not offer a category for expenses and incomes together", async () => {
    vi.mocked(transactionsApi.list).mockResolvedValue([
      rows[0],
      { ...rows[1], type: "income", category: "salaire" }
    ]);
    await startSelecting();
    tick("Tout sélectionner");
    await screen.findByText(/Sélection\s: 2/);
    choose("Modifier");
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.queryByLabelText("Catégorie")).not.toBeInTheDocument();
    expect(dialog.getByText(/Pour changer aussi la catégorie/)).toBeInTheDocument();
  });

  it("copies the selected ones to the chosen date, with the same amount", async () => {
    vi.mocked(transactionsApi.record).mockResolvedValue(transaction);
    await startSelecting();
    tick("Sélectionner Pain");
    choose("Dupliquer");
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByLabelText("Date des copies")).toHaveValue(isoDay());
    fireEvent.change(dialog.getByLabelText("Date des copies"), { target: { value: "2027-01-02" } });
    fireEvent.click(dialog.getByRole("button", { name: "Dupliquer" }));

    await waitFor(() => expect(transactionsApi.record).toHaveBeenCalledTimes(1));
    expect(transactionsApi.record).toHaveBeenCalledWith(
      "foyer-1",
      expect.objectContaining({ note: "Pain", amountCents: 1000, date: "2027-01-02" })
    );
  });

  it("deletes everything that matches the filters, beyond the first page, once confirmed", async () => {
    // The bottom of the list is never in view: only "Tout sélectionner" loads the rest.
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}
        disconnect() {}
      }
    );
    const all = Array.from({ length: 60 }, (_, i) => ({
      ...transaction,
      id: `t${i}`,
      note: `N${i}`
    }));
    vi.mocked(transactionsApi.list).mockImplementation(async (_, { limit } = {}) =>
      all.slice(0, limit)
    );
    vi.mocked(transactionsApi.remove).mockResolvedValue(undefined);
    await startSelecting();
    tick("Tout sélectionner");
    expect(await screen.findByText(/Sélection\s: 60/)).toBeInTheDocument();
    tick("Sélectionner N59");
    choose("Supprimer");
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText(/59 transactions seront supprimées/)).toBeInTheDocument();
    expect(transactionsApi.remove).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", { name: "Supprimer" }));

    await waitFor(() => expect(transactionsApi.remove).toHaveBeenCalledTimes(59));
    expect(transactionsApi.remove).not.toHaveBeenCalledWith("foyer-1", "t59", 1);
    vi.unstubAllGlobals();
  });

  it("empties the selection when a filter changes", async () => {
    await startSelecting();
    tick("Sélectionner Pain");
    expect(screen.getByText(/Sélection\s: 1/)).toBeInTheDocument();
    tick("À vérifier seulement");
    expect(await screen.findByText(/Sélection\s: 0/)).toBeInTheDocument();
    expect(await screen.findByRole("checkbox", { name: "Sélectionner Pain" })).not.toBeChecked();
  });
});
