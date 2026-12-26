import { useEffect, useState } from "react";
import { CircleCheck } from "lucide-react";

let show: (message: string) => void = () => undefined;

/** Confirms a finished action (docs/DESIGN.md §12). Errors stay next to what caused them instead. */
export function toast(message: string) {
  show(message);
}

/** Mounted once by AppLayout. */
export default function Toaster() {
  // An object, so that the same message twice in a row restarts the timer.
  const [toasted, setToasted] = useState<{ message: string } | null>(null);

  useEffect(() => {
    show = (message) => setToasted({ message });
    return () => {
      show = () => undefined;
    };
  }, []);

  useEffect(() => {
    if (!toasted) return;
    const timer = setTimeout(() => setToasted(null), 5000);
    return () => clearTimeout(timer);
  }, [toasted]);

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-lg bottom-xl z-30 flex justify-center"
    >
      {toasted && (
        <p className="flex items-center gap-sm rounded-btn border border-white/20 bg-night-blue px-lg py-md text-sm text-white shadow-card">
          <CircleCheck size={18} aria-hidden="true" className="shrink-0 text-champagne" />
          {toasted.message}
        </p>
      )}
    </div>
  );
}
