import { useEffect, type ReactNode } from "react";
import HouseIllustration from "./HouseIllustration.js";
import LanguageSelect from "./LanguageSelect.js";
import Logo from "./Logo.js";
import Wave from "./Wave.js";
import { language, setLanguage, t } from "../lib/i18n.js";
import { forgetAnswers } from "../lib/pwa.js";

/** Brand panel beside the signed-out forms. */
export default function AuthShell({ children }: { children: ReactNode }) {
  useEffect(forgetAnswers, []);

  return (
    <div className="grid min-h-screen grid-rows-[auto_1fr] bg-surface lg:grid-cols-[45fr_55fr] lg:grid-rows-none">
      <header className="flex flex-col items-center bg-night-blue pt-2xl lg:pt-[14vh]">
        <Logo centered />
        <HouseIllustration className="mt-auto hidden w-3/5 max-w-sm pt-2xl text-champagne lg:block" />
        <div className="relative mt-xl w-full lg:mt-0">
          <Wave className="h-16 w-full lg:h-[34vh]" />
          <p className="absolute inset-x-0 bottom-[14%] mx-auto hidden max-w-60 text-center text-lg leading-relaxed text-night-blue lg:block">
            {t("Comprendre son argent, maîtriser son budget, anticiper sereinement l'avenir.")}
          </p>
        </div>
      </header>
      <main className="flex items-center justify-center px-xl py-2xl">
        <div className="w-full max-w-sm">
          {children}
          <div className="mt-2xl border-t border-line pt-xl">
            <LanguageSelect value={language} onChange={setLanguage} />
          </div>
        </div>
      </main>
    </div>
  );
}
