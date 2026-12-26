import { t } from "../lib/i18n.js";

/** Wordmark for dark backgrounds, underlined with the champagne stroke. */
export default function Logo({ centered = false }: { centered?: boolean }) {
  return (
    <div className={`text-white ${centered ? "text-center" : ""}`}>
      <p className={`font-semibold tracking-[0.12em] ${centered ? "text-5xl" : "text-3xl"}`}>
        FINÉA
      </p>
      <svg
        viewBox="0 0 80 8"
        className={`h-2 text-champagne ${centered ? "mx-auto w-24" : "ml-xl w-14"}`}
        aria-hidden="true"
      >
        <path d="M0 6 Q40 0 80 2 Q40 3 0 6Z" fill="currentColor" />
      </svg>
      <p className={`mt-sm ${centered ? "text-lg" : "text-xs"}`}>
        {t("La finance en toute simplicité.")}
      </p>
    </div>
  );
}
