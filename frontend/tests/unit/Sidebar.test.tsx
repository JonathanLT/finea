import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import Sidebar from "../../src/components/Sidebar.js";

const open = () =>
  render(
    <MemoryRouter>
      <Sidebar members={1} />
    </MemoryRouter>
  );

afterEach(() => vi.unstubAllEnvs());

it("shows the short SHA of the deployed commit, white in every theme", () => {
  vi.stubEnv("VITE_COMMIT", "6edd6be0123456789abcdef0123456789abcdef0");
  open();
  expect(screen.getByText("6edd6be")).toHaveClass("text-white");
});

it("shows nothing when the commit is unknown", () => {
  vi.stubEnv("VITE_COMMIT", "");
  const { container } = open();
  expect(container.querySelector("p.text-white")).toBeNull();
});
