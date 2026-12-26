export const THEMES = ["clair", "sombre", "foret", "contraste", "systeme"] as const;
export type Theme = (typeof THEMES)[number];

const STORAGE_KEY = "finea-theme";
const prefersDark = matchMedia("(prefers-color-scheme: dark)");

export function currentTheme(): Theme {
  const stored = localStorage.getItem(STORAGE_KEY);
  return THEMES.find((theme) => theme === stored) ?? "clair";
}

/** index.html does the same before the first paint. */
function applyTheme() {
  const theme = currentTheme();
  document.documentElement.dataset.theme =
    theme === "systeme" && prefersDark.matches ? "sombre" : theme;
}

export function setTheme(theme: Theme) {
  localStorage.setItem(STORAGE_KEY, theme);
  applyTheme();
}

prefersDark.addEventListener("change", applyTheme);
