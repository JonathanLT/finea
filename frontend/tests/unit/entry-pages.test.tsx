import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AuthPage from "../../src/pages/AuthPage.js";
import FoyerCreate from "../../src/pages/FoyerCreate.js";
import FoyerSwitcher from "../../src/pages/FoyerSwitcher.js";
import { ApiError } from "../../src/services/apiClient.js";
import { foyersApi } from "../../src/services/foyersApi.js";
import { foyer } from "../fixtures.js";

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<FoyerSwitcher openSingle />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/foyers" element={<FoyerSwitcher />} />
        <Route path="/foyers/new" element={<FoyerCreate />} />
        <Route path="/foyers/f1/dashboard" element={<p>Le tableau de bord</p>} />
      </Routes>
    </MemoryRouter>
  );

afterEach(() => vi.restoreAllMocks());

describe("AuthPage", () => {
  it("offers Google, and says when it failed", () => {
    open("/auth?error=google_failed");
    expect(screen.getByRole("link", { name: "Se connecter avec Google" })).toHaveAttribute(
      "href",
      "/api/auth/google"
    );
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("tells someone who was not invited what to do (045)", () => {
    open("/auth?error=invitation_only");
    expect(screen.getByRole("alert")).toHaveTextContent("ouvrez le lien de l'e-mail");
  });
});

describe("FoyerSwitcher", () => {
  it("opens a single household from the home page, but lists it on its own page", async () => {
    vi.spyOn(foyersApi, "list").mockResolvedValue([foyer]);
    open("/foyers");
    expect(await screen.findByRole("link", { name: /Famille Dupont/ })).toBeInTheDocument();
    open("/");
    expect(await screen.findByText("Le tableau de bord")).toBeInTheDocument();
  });

  it("offers to create a household, or to leave, to someone who has none", async () => {
    vi.spyOn(foyersApi, "list").mockResolvedValue([]);
    open("/");
    expect(await screen.findByRole("button", { name: "Supprimer mon compte" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Nouveau foyer" })).toHaveAttribute(
      "href",
      "/foyers/new"
    );
  });

  it("says why it has nothing to show", async () => {
    vi.spyOn(foyersApi, "list").mockRejectedValue(new ApiError(500, "Panne"));
    open("/foyers");
    expect(await screen.findByRole("alert")).toHaveTextContent("Panne");
  });
});

describe("FoyerCreate", () => {
  it("creates the household in its currency, then opens it", async () => {
    const create = vi.spyOn(foyersApi, "create").mockResolvedValue(foyer);
    open("/foyers/new");
    fireEvent.change(screen.getByLabelText("Nom du foyer"), { target: { value: "Dupont" } });
    fireEvent.change(screen.getByLabelText("Devise"), { target: { value: "CHF" } });
    fireEvent.click(screen.getByRole("button", { name: "Créer le foyer" }));
    expect(await screen.findByText("Le tableau de bord")).toBeInTheDocument();
    expect(create).toHaveBeenCalledWith("Dupont", "CHF");
  });
});
