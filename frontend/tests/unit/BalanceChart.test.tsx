import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import BalanceChart from "../../src/components/BalanceChart.js";

const points = [
  { label: "avr.", fullLabel: "Fin avril 2025", amountCents: 250000, projected: false },
  { label: "mai", fullLabel: "Fin mai 2025", amountCents: 245875, projected: false },
  { label: "juin", fullLabel: "Fin juin 2025", amountCents: 273150, projected: true }
];

it("keeps recorded and projected balances distinguishable", () => {
  const { container } = render(<BalanceChart points={points} />);

  expect(screen.getByRole("button", { name: /Fin mai 2025.*solde réel/ })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Fin juin 2025.*projection/ })).toBeInTheDocument();
  // Only the segment leading to the projected point is dashed.
  expect(container.querySelectorAll("path[stroke-dasharray]")).toHaveLength(1);

  expect(screen.getByText("projeté")).toBeInTheDocument();
  fireEvent.focus(screen.getByRole("button", { name: /Fin mai 2025/ }));
  expect(screen.getByText("réel")).toBeInTheDocument();
});
