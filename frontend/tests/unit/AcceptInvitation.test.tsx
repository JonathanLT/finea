import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import AcceptInvitation from "../../src/pages/AcceptInvitation.js";

afterEach(() => vi.unstubAllGlobals());

const JOIN = { name: "Rejoindre le foyer" };
const SIGN_IN = { name: "Se connecter avec Google" };
const OTHER_ACCOUNT = { name: "Utiliser un autre compte Google" };

/** Opens the invitation sent to camille@example.com, on a device where `email` is signed in. */
async function open(email: string | null) {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (path) => {
      if (String(path).startsWith("/api/invitations/")) {
        const preview = { foyerName: "Dupont", invitedEmail: "camille@example.com" };
        return new Response(JSON.stringify({ ...preview, status: "pending" }));
      }
      return new Response(JSON.stringify({ email }), { status: email ? 200 : 401 });
    })
  );
  render(
    <MemoryRouter initialEntries={["/invitations/a-token"]}>
      <Routes>
        <Route path="/invitations/:token" element={<AcceptInvitation />} />
      </Routes>
    </MemoryRouter>
  );
  await screen.findByRole(email ? "button" : "link", email ? JOIN : SIGN_IN);
}

it("lets the invited person use their own account when someone else is signed in", async () => {
  await open("alex@example.com");
  expect(screen.getByText(/alex@example\.com/)).toBeInTheDocument();
  expect(screen.getByRole("link", OTHER_ACCOUNT)).toHaveAttribute(
    "href",
    "/api/auth/google?invitation=a-token"
  );
});

it("only offers to join with the account that was invited", async () => {
  await open("Camille@example.com");
  expect(screen.queryByRole("link", OTHER_ACCOUNT)).not.toBeInTheDocument();
});

it("asks to sign in when nobody is", async () => {
  await open(null);
  expect(screen.queryByRole("button", JOIN)).not.toBeInTheDocument();
});
