import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AppLayout, { useFoyer } from "../../src/components/AppLayout.js";
import { currencySymbol } from "../../src/lib/currency.js";

const foyer = (id: string, currency: string) => ({ id, name: `Foyer ${id}`, currency });
const answers: Record<string, unknown> = {
  "/api/auth/me": { id: "user-1", email: "a@example.com", firstName: "Ana", language: "fr" },
  "/api/foyers": [foyer("paris", "EUR"), foyer("geneve", "CHF")],
  "/api/foyers/geneve/members": [],
  "/api/foyers/paris/members": []
};
const fetchMock = vi.fn<typeof fetch>();
const answer = (path: string) =>
  answers[path]
    ? Promise.resolve(new Response(JSON.stringify(answers[path])))
    : Promise.reject(new TypeError("Failed to fetch"));

beforeEach(() => {
  fetchMock.mockImplementation((path) => answer(String(path)));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

function Page() {
  return <p>{`${useFoyer().foyer.name}, ${currencySymbol()}`}</p>;
}

function open(foyerId: string) {
  render(
    <MemoryRouter initialEntries={[`/foyers/${foyerId}`]}>
      <Link to="/foyers/geneve">Genève</Link>
      <Routes>
        <Route path="/auth" element={<p>Connexion</p>} />
        <Route path="/foyers/:foyerId" element={<AppLayout />}>
          <Route index element={<Page />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

it("ignores the late answer for a foyer that the member has left", async () => {
  let release = () => undefined as void;
  const late = new Promise<void>((resolve) => (release = resolve));
  fetchMock.mockImplementation((path) =>
    String(path).includes("paris") ? late.then(() => answer(String(path))) : answer(String(path))
  );

  open("paris");
  fireEvent.click(screen.getByText("Genève"));
  expect(await screen.findByText("Foyer geneve, CHF")).toBeInTheDocument();
  release();
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(screen.getByText("Foyer geneve, CHF")).toBeInTheDocument();
  expect(currencySymbol()).toBe("CHF");
});

it("stays on the page when signing out cannot reach the server", async () => {
  open("paris");
  fireEvent.click(await screen.findByRole("button", { name: "Se déconnecter" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Connexion impossible");
  expect(screen.queryByText("Connexion")).not.toBeInTheDocument();

  answers["/api/auth/logout"] = {};
  fireEvent.click(screen.getByRole("button", { name: "Se déconnecter" }));
  await waitFor(() => expect(screen.getByText("Connexion")).toBeInTheDocument());
});

it("keeps the message when signing out right as the page appears", async () => {
  delete answers["/api/auth/logout"];
  new MutationObserver((_, observer) => {
    const button = screen.queryByRole("button", { name: "Se déconnecter" });
    if (!button) return;
    observer.disconnect();
    button.click();
  }).observe(document.body, { childList: true, subtree: true });
  open("paris");
  expect(await screen.findByRole("alert")).toHaveTextContent("Connexion impossible");
});
