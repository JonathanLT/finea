import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import ActivityPage from "../../src/pages/ActivityPage.js";
import { activityApi, type ActivityEntry } from "../../src/services/activityApi.js";
import { ApiError } from "../../src/services/apiClient.js";

vi.mock("../../src/components/AppLayout.js", async () => {
  const { context } = await import("../fixtures.js");
  return { useFoyer: () => context };
});
afterEach(() => vi.restoreAllMocks());

const entry = (name: string, createdAt: string): ActivityEntry => ({
  id: name,
  actorName: "Alice",
  action: "created",
  subject: "account",
  details: { name },
  createdAt
});
const open = () =>
  render(
    <MemoryRouter>
      <ActivityPage />
    </MemoryRouter>
  );

it("says who did what, then what came before", async () => {
  const list = vi
    .spyOn(activityApi, "list")
    .mockResolvedValueOnce({ entries: [entry("Livret", "2026-12-02T10:00:00Z")], hasMore: true })
    .mockResolvedValueOnce({ entries: [entry("Joint", "2026-12-01T10:00:00Z")], hasMore: false });
  open();
  expect(await screen.findByText("Alice a ajouté le compte « Livret »")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Voir plus" }));
  expect(await screen.findByText("Alice a ajouté le compte « Joint »")).toBeInTheDocument();
  expect(list).toHaveBeenLastCalledWith("f1", "2026-12-02T10:00:00Z");
  expect(screen.queryByRole("button", { name: "Voir plus" })).not.toBeInTheDocument();
});

it("says why it has nothing to show", async () => {
  vi.spyOn(activityApi, "list").mockRejectedValue(new ApiError(500, "Panne"));
  open();
  expect(await screen.findByRole("alert")).toHaveTextContent("Panne");
});
