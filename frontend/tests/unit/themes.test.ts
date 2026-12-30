/// <reference types="vite/client" />
import colors from "tailwindcss/colors";
import { describe, expect, it } from "vitest";
import css from "../../src/styles/themes.css?raw";

type Palette = Record<string, number[]>;

function parse(selector: string): Palette {
  const block = css.split(`${selector} {`)[1].split("}")[0];
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+): (?:#(\w{6})|(\d+ \d+ \d+));/g)].map(([, name, hex, rgb]) => [
      name,
      hex ? [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) : rgb.split(" ").map(Number)
    ])
  );
}

const root = parse(":root");
const themes: [string, Palette][] = [
  ["clair", root],
  ...["sombre", "foret", "contraste"].map((name): [string, Palette] => [
    name,
    { ...root, ...parse(`[data-theme="${name}"]`) }
  ])
];

function luminance(rgb: number[]) {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: number[], b: number[]) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

const TINTS = ["tint-blue", "tint-green", "tint-red", "tint-gold", "champagne-soft", "soft-gray"];
const PAGES = ["surface", "ivory"];

/** [text, backgrounds it is used on] */
const TEXT: [string, string[]][] = [
  ["ink", [...PAGES, ...TINTS]],
  ["slate-blue", [...PAGES, "soft-gray", "champagne-soft"]],
  ["link", PAGES],
  ["real-line", [...PAGES, "tint-blue"]],
  ["expense-text", [...PAGES, "tint-red"]],
  ["positive-text", [...PAGES, "tint-green"]],
  ["warning-text", [...PAGES, "tint-gold", "champagne-soft"]],
  ["night-blue", ["champagne"]]
];

describe.each(themes)("thème %s", (name, palette) => {
  it("keeps every text readable (WCAG 2.2 AA, AAA for the high-contrast theme)", () => {
    const minimum = name === "contraste" ? 7 : 4.5;
    const failures = TEXT.flatMap(([text, backgrounds]) =>
      backgrounds.map((bg) => [`${text} / ${bg}`, contrast(palette[text], palette[bg])] as const)
    ).filter(([, ratio]) => ratio < minimum);
    expect(failures).toEqual([]);
  });

  it("keeps white readable on every solid fill", () => {
    const white = [255, 255, 255];
    for (const fill of ["night-blue", "primary", "primary-hover", "danger"]) {
      expect(contrast(white, palette[fill]), fill).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps icons and chart lines visible (3:1)", () => {
    for (const bg of ["surface", "tint-gold", "champagne-soft"]) {
      expect(contrast(palette["champagne-dark"], palette[bg]), bg).toBeGreaterThanOrEqual(3);
    }
  });

  it("keeps today's point visible on the chart, whose colors ignore the theme (3:1)", () => {
    const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const best = (fill: string) =>
      Math.max(
        contrast(rgb(fill), palette.surface),
        contrast(rgb(colors.slate[900]), palette.surface)
      );
    expect(contrast(rgb(colors.red[500]), palette.surface)).toBeGreaterThanOrEqual(3);
    expect(contrast(rgb(colors.green[600]), palette.surface)).toBeGreaterThanOrEqual(3);
    // White relies on its dark ring in the light themes.
    expect(best("#ffffff")).toBeGreaterThanOrEqual(3);
  });
});
