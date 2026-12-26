import { useSearchParams } from "react-router-dom";
import { currentMonth } from "./dates.js";

/** A choice kept in the page's address: going back to the page, or a link, finds it again. */
function useParam(name: string, valid: RegExp, fallback: string) {
  const [params, setParams] = useSearchParams();
  const asked = params.get(name) ?? "";

  function choose(value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value === fallback) next.delete(name);
        else next.set(name, value);
        return next;
      },
      { replace: true }
    );
  }
  return [valid.test(asked) ? asked : fallback, choose] as const;
}

/** The month on screen, "YYYY-MM"; the current one by default. */
export function useMonth() {
  return useParam("month", /^\d{4}-(0[1-9]|1[0-2])$/, currentMonth());
}

/** The number of months on screen: 3, 6 or 12. */
export function usePeriod() {
  const [months, choose] = useParam("months", /^(3|6|12)$/, "6");
  return [Number(months), (count: number) => choose(String(count))] as const;
}
