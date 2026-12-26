import { useState } from "react";
import { authApi } from "../services/authApi.js";
import { errorMessage } from "../services/apiClient.js";
import { language, setLanguage, t, type Language } from "../lib/i18n.js";
import { currentTheme, setTheme, THEMES, type Theme } from "../lib/theme.js";
import LanguageSelect from "./LanguageSelect.js";

const THEME_LABELS: Record<Theme, string> = {
  clair: t("Clair"),
  sombre: t("Sombre"),
  foret: t("Forêt"),
  contraste: t("Contraste élevé"),
  systeme: t("Comme l'appareil")
};

export default function DisplaySettings() {
  const [theme, setChosenTheme] = useState(currentTheme());
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function changeLanguage(next: Language) {
    setError(null);
    setPending(true);
    try {
      await authApi.updateMe({ language: next });
      setLanguage(next);
    } catch (err) {
      setError(errorMessage(err));
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-xl">
      <fieldset>
        <legend className="field-label">{t("Thème")}</legend>
        <div className="grid grid-cols-2 gap-md sm:grid-cols-3">
          {THEMES.map((option) => (
            <label
              key={option}
              className="cursor-pointer rounded-card border border-field-border p-sm has-[:checked]:border-link has-[:checked]:ring-1 has-[:checked]:ring-link"
            >
              <span
                aria-hidden="true"
                className="flex h-14 overflow-hidden rounded-field border border-line"
              >
                {(option === "systeme" ? ["clair", "sombre"] : [option]).map((preview) => (
                  <span key={preview} data-theme={preview} className="flex flex-1 bg-ivory">
                    <span className="w-1/4 bg-night-blue" />
                    <span className="m-sm flex flex-1 items-center gap-xs rounded-sm bg-surface px-sm">
                      <span className="h-1.5 flex-1 rounded-badge bg-ink" />
                      <span className="h-2 w-2 rounded-full bg-champagne" />
                    </span>
                  </span>
                ))}
              </span>
              <span className="mt-sm flex min-h-6 items-center gap-sm text-sm">
                <input
                  type="radio"
                  name="theme"
                  checked={theme === option}
                  onChange={() => {
                    setTheme(option);
                    setChosenTheme(option);
                  }}
                  className="h-4 w-4 accent-primary"
                />
                {THEME_LABELS[option]}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="max-w-xs">
        <LanguageSelect
          value={language}
          disabled={pending}
          onChange={(next) => void changeLanguage(next)}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-expense-text">
          {error}
        </p>
      )}
      <p className="text-sm text-slate-blue">
        {t(
          "Le thème s'applique à cet appareil. La langue vous suit sur tous vos appareils et dans les e-mails."
        )}
      </p>
    </div>
  );
}
