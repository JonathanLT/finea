// Values live in src/styles/themes.css, one set per theme. night-blue is the brand surface and
// stays dark in every theme; text uses ink, cards and fields use surface.
const COLORS = [
  "ink",
  "surface",
  "night-blue",
  "primary",
  "primary-hover",
  "danger",
  "slate-blue",
  "champagne",
  "champagne-soft",
  "champagne-dark",
  "ivory",
  "soft-gray",
  "line",
  "field-border",
  "real-line",
  "link",
  "tint-blue",
  "tint-green",
  "tint-red",
  "tint-gold",
  "expense-text",
  "positive-text",
  "warning-text"
];

// Tokens from docs/DESIGN.md §6 (radii, spacing); colors are sampled from the approved mockups,
// which run bluer and warmer than the docs/DESIGN.md §3 hexes.
// CommonJS on purpose: Node never reloads an ES or TypeScript module that Tailwind requires, so
// the running dev server would ignore every change made here.
/** @type {import("tailwindcss").Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: Object.fromEntries(
        COLORS.map((name) => [name, `rgb(var(--${name}) / <alpha-value>)`])
      ),
      spacing: {
        xs: "4px",
        sm: "8px",
        md: "12px",
        lg: "16px",
        xl: "24px",
        "2xl": "32px",
        "3xl": "48px",
        "4xl": "64px"
      },
      borderRadius: {
        btn: "12px",
        field: "10px",
        card: "14px",
        surface: "18px",
        badge: "999px"
      },
      boxShadow: {
        card: "0 2px 12px rgba(23, 43, 58, 0.05)"
      },
      fontFamily: {
        sans: ["Inter Variable", "Inter", "system-ui", "sans-serif"]
      }
    }
  },
  plugins: []
};
