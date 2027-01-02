import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SettingsPage from "../../src/pages/SettingsPage.js";
import { ApiError } from "../../src/services/apiClient.js";
import { authApi } from "../../src/services/authApi.js";
import { foyersApi } from "../../src/services/foyersApi.js";
import { receiptsApi } from "../../src/services/receiptsApi.js";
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
  beforeEach(() => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.spyOn(receiptsApi, "usage").mockRejectedValue(new ApiError(0, ""));
  });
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

  it("saves the alert threshold, for any member, and shows a refusal (047)", async () => {
    context.foyer = { ...foyer, myRole: "member", alertThresholdCents: 15050 };
    const save = vi.spyOn(foyersApi, "setAlertThreshold").mockResolvedValue(undefined);
    open();
    const field = screen.getByLabelText("Seuil d'alerte (€)");
    expect(field).toHaveValue(150.5);
    expect(field).toHaveAttribute("min", "0");
    fireEvent.change(field, { target: { value: "200" } });
    fireEvent.submit(field);
    await waitFor(() => expect(context.reload).toHaveBeenCalled());
    expect(save).toHaveBeenCalledWith("f1", 20000);

    save.mockRejectedValue(new ApiError(400, "Refusé"));
    fireEvent.submit(field);
    expect(await screen.findByRole("alert")).toHaveTextContent("Refusé");
  });

  it("shows the room that receipts take, with a warning from 80 % (045)", async () => {
    const MB = 1024 * 1024;
    const usage = vi.spyOn(receiptsApi, "usage");
    usage.mockResolvedValue({ usedBytes: 12 * MB, limitBytes: 200 * MB });
    const { unmount } = open();
    expect(await screen.findByText(/Justificatifs : 12\sMo sur 200\sMo/)).toBeInTheDocument();
    expect(screen.queryByText(/Il reste peu de place/)).toBeNull();
    unmount();
    usage.mockResolvedValue({ usedBytes: 160 * MB, limitBytes: 200 * MB });
    open();
    expect(await screen.findByText(/Il reste peu de place/)).toBeInTheDocument();
  });
});
