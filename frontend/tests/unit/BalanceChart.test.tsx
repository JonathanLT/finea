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

// On 15 June, halfway, the line is halfway between the two balances: 2 595,13 €.
it.each([
  [300000, /3\s000,00\s€,\sau-dessus\sde\sla\sprojection\s\(2\s595,13\s€\)/, "bg-green-600"],
  [-900000, /-9\s000,00\s€,\sen\sdessous\sde\sla\sprojection\s\(2\s595,13\s€\)/, "bg-red-500"],
  [259513, /2\s595,13\s€,\ségal\sà\sla\sprojection\s\(2\s595,13\s€\)/, "bg-white"]
])("places today's %i cents against the line", (amountCents, name, color) => {
  render(<BalanceChart points={points} today={{ position: 1.5, amountCents }} />);
  const today = screen.getByRole("button", { name });
  expect(today.firstChild).toHaveClass(color);
  expect(today.style.left).toBe("75%");
  // The scale includes it.
  expect(parseFloat(today.style.top)).toBeGreaterThanOrEqual(0);
  expect(parseFloat(today.style.top)).toBeLessThanOrEqual(100);
  // Its bubble is the one shown first.
  expect(screen.getByText("2 595,13 € projeté")).toBeInTheDocument();
  fireEvent.focus(screen.getByRole("button", { name: /Fin juin 2025/ }));
  expect(screen.queryByText("2 595,13 € projeté")).not.toBeInTheDocument();
  fireEvent.focus(today);
  expect(screen.getByText("2 595,13 € projeté")).toBeInTheDocument();
});

it("has no point for today unless given one", () => {
  render(<BalanceChart points={points} />);
  expect(screen.queryByRole("button", { name: /Aujourd'hui/ })).not.toBeInTheDocument();
});
