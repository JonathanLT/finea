import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SettingsPage from "../../src/pages/SettingsPage.js";
import { ApiError } from "../../src/services/apiClient.js";
import { authApi } from "../../src/services/authApi.js";
import { foyersApi } from "../../src/services/foyersApi.js";
import { context, foyer, me } from "../fixtures.js";

vi.mock("../../src/components/AppLayout.js", async () => {
  const { context } = await import("../fixtures.js");
  return { useFoyer: () => context };
});

const open = () =>
  render(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>
  );

describe("SettingsPage", () => {
  // jsdom has none.
  beforeEach(() => void vi.stubGlobal("matchMedia", () => ({ matches: false })));
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    context.foyer = foyer;
  });

  it("leads to each of its sections, and saves a choice of email", async () => {
    const updateMe = vi.spyOn(authApi, "updateMe").mockResolvedValue(me);
    open();
    const links = within(
      screen.getByRole("navigation", { name: "Rubriques des paramètres" })
    ).getAllByRole("link");
    for (const link of links) {
      expect(screen.getByRole("region", { name: link.textContent!.trim() })).toHaveAttribute(
        "id",
        link.getAttribute("href")!.slice(1)
      );
    }
    fireEvent.click(screen.getByLabelText(/Le bilan du mois/));
    expect(updateMe).toHaveBeenCalledWith({ notifyMonthly: true });
    await waitFor(() => expect(context.reload).toHaveBeenCalled());
  });

  it("asks before changing the currency, and shows a refusal", async () => {
    const update = vi.spyOn(foyersApi, "update").mockRejectedValue(new ApiError(403, "Refusé"));
    open();
    fireEvent.change(screen.getByLabelText("Devise"), { target: { value: "CHF" } });
    expect(update).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Changer la devise" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Refusé");
    expect(update).toHaveBeenCalledWith("f1", { currency: "CHF" });
  });

  it("leaves the currency to the admins", () => {
    context.foyer = { ...foyer, myRole: "member" };
    open();
    expect(screen.getByLabelText("Devise")).toBeDisabled();
  });
});
