import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MembersList from "../../src/pages/MembersList.js";
import { ApiError } from "../../src/services/apiClient.js";
import { foyersApi } from "../../src/services/foyersApi.js";
import { context, foyer } from "../fixtures.js";

vi.mock("../../src/components/AppLayout.js", async () => {
  const { context } = await import("../fixtures.js");
  return { useFoyer: () => context };
});

const open = () =>
  render(
    <MemoryRouter>
      <MembersList />
    </MemoryRouter>
  );

describe("MembersList", () => {
  beforeEach(() => {
    vi.spyOn(foyersApi, "listInvitations").mockResolvedValue([
      { id: "i1", email: "zoe@example.com", expiresAt: "2027-01-01T00:00:00.000Z" }
    ]);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    context.foyer = foyer;
  });

  it("lets an admin invite someone, but not leave the household without one", async () => {
    const invite = vi
      .spyOn(foyersApi, "invite")
      .mockResolvedValue({ id: "i2", email: "max@example.com", status: "pending" });
    open();
    expect(screen.getByText("Alice Dupont")).toBeInTheDocument();
    expect(await screen.findByText(/zoe@example\.com/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Quitter le foyer" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Inviter un membre" }));
    fireEvent.change(await screen.findByLabelText("Adresse e-mail"), {
      target: { value: "max@example.com" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer l'invitation" }));
    await waitFor(() => expect(invite).toHaveBeenCalledWith("f1", "max@example.com"));
  });

  it("only lets the others look, or leave after a confirmation", async () => {
    context.foyer = { ...foyer, myRole: "member" };
    const leave = vi.spyOn(foyersApi, "leave").mockResolvedValue();
    open();
    expect(foyersApi.listInvitations).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Inviter un membre" })).not.toBeInTheDocument();
    expect(screen.queryByText("Remettre le foyer à zéro")).not.toBeInTheDocument();
    expect(screen.queryByText("Retirer du foyer")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Quitter le foyer" }));
    expect(leave).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: "Quitter le foyer" }).at(-1)!);
    await waitFor(() => expect(leave).toHaveBeenCalledWith("f1"));
  });

  it("resets the household for an admin, once the box is ticked", async () => {
    const reset = vi.spyOn(foyersApi, "reset").mockResolvedValue();
    context.reload.mockClear();
    open();
    fireEvent.click(screen.getByRole("button", { name: "Remettre le foyer à zéro" }));
    fireEvent.click(await screen.findByRole("button", { name: "Tout effacer" }));
    expect(reset).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText("J'ai compris que ces données seront perdues"));
    fireEvent.click(screen.getByRole("button", { name: "Tout effacer" }));
    await waitFor(() => expect(context.reload).toHaveBeenCalled());
    expect(reset).toHaveBeenCalledWith("f1");
  });

  it("says when the invitations did not load", async () => {
    vi.mocked(foyersApi.listInvitations).mockRejectedValue(new ApiError(500, "Panne"));
    open();
    expect(await screen.findByRole("alert")).toHaveTextContent("Panne");
  });
});
