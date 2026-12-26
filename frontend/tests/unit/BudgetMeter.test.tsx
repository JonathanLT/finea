import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import BudgetMeter from "../../src/components/BudgetMeter.js";

it.each([
  [5000, 0, /^Il reste 50,00/],
  [5000, 5000, /^Il reste 50,00/],
  [5000, 5001, /^Sera dépassé de 0,01/],
  [9000, 0, /^Presque atteint : il reste 10,00/],
  [10000, 0, /^Presque atteint : il reste 0,00/],
  [10001, 500, /^Dépassé de 0,01/]
])("says where 100 € stand with %i cents spent and %i to come", (spent, upcoming, state) => {
  render(
    <BudgetMeter label="Loisirs" spentCents={spent} budgetCents={10000} upcomingCents={upcoming} />
  );
  expect(screen.getByText((text) => state.test(text.replace(/\s/g, " ")))).toBeInTheDocument();
  expect(screen.queryAllByText(/^À venir/)).toHaveLength(upcoming > 0 ? 1 : 0);
});

it("counts what the months before left, and says so (037)", () => {
  const amounts = { budgetCents: 10000, carriedCents: 7000, spentCents: 12000, upcomingCents: 0 };
  render(<BudgetMeter label="Loisirs" {...amounts} />);
  expect(screen.getByText("Il reste 50,00 €")).toBeInTheDocument();
  expect(screen.getByText("120,00 € sur 170,00 €")).toBeInTheDocument();
  expect(screen.getByText("Dont 70,00 € restés des mois précédents")).toBeInTheDocument();
});
