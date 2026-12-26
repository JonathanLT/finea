import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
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
      setVerified: vi.fn()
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
