import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import DailyChart from "../../src/components/DailyChart.js";
import type { DailyProjection } from "../../src/services/dashboardApi.js";

const day = (date: string, balanceCents: number, more = {}) => ({
  date,
  balanceCents,
  estimatedCents: 0,
  movements: [],
  ...more
});
const projection: DailyProjection = {
  lowPoint: { date: "2026-12-12", amountCents: 4000, projected: true },
  days: [
    day("2026-12-11", 86000, { estimatedCents: 2000 }),
    day("2026-12-12", 4000, {
      estimatedCents: 2000,
      movements: [{ category: "logement", note: "Loyer", effectCents: -80000 }]
    }),
    day("2026-12-13", 214000, {
      movements: [{ category: "salaire", note: null, effectCents: 210000 }]
    }),
    day("2026-12-14", 214000)
  ]
};

it("starts on the low point, and tells what moves the balance on any day", () => {
  const { container } = render(<DailyChart projection={projection} thresholdCents={0} />);
  expect(screen.getByText(/Point bas estimé/)).toHaveTextContent("40,00 € le 12 décembre 2026");
  expect(screen.queryByText("Seuil")).not.toBeInTheDocument();
  const slider = screen.getByRole("slider", { name: "Jour affiché" });
  expect(slider).toHaveAttribute("aria-valuetext", expect.stringMatching(/12 décembre.*40,00/));
  const details = within(container.querySelector<HTMLElement>("[aria-live]")!);
  expect(details.getByText("Loyer").closest("li")).toHaveTextContent("-800,00 €");
  // The estimate is named apart from what is planned.
  expect(details.getByText("Dépenses courantes estimées").closest("li")).toHaveTextContent(
    "-20,00 €"
  );

  fireEvent.change(slider, { target: { value: "2" } });
  expect(details.getByText("Salaire").closest("li")).toHaveTextContent("+2 100,00 €");
  fireEvent.change(slider, { target: { value: "3" } });
  expect(details.getByText("Aucun mouvement prévu.")).toBeInTheDocument();
});

it("lists every day, and names the threshold", () => {
  render(<DailyChart projection={projection} thresholdCents={20000} />);
  const list = screen.getByText("Voir tous les jours").closest("details")!;
  expect(list.querySelectorAll("ul.divide-y > li")).toHaveLength(4);
  expect(screen.getByText(/Seuil d'alerte/)).toHaveTextContent("200,00 €");
  expect(screen.getByText("Seuil")).toBeInTheDocument();
});

it("does not call today's balance an estimate", () => {
  const lowPoint = { date: "2026-12-11", amountCents: 1000, projected: false };
  render(<DailyChart projection={{ ...projection, lowPoint }} thresholdCents={0} />);
  expect(screen.getByText(/votre solde d'aujourd'hui/)).toHaveTextContent("10,00 €");
  expect(screen.queryByText(/estimé :/)).not.toBeInTheDocument();
});
