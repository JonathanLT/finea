import { useEffect, useRef, type ReactNode } from "react";

interface Props {
  label: string;
  trigger: ReactNode;
  wide?: boolean;
  children: ReactNode;
}

/** Disclosure menu on native <details>, closed by Escape, an outside click or a choice. */
export default function Menu({ label, trigger, wide = false, children }: Props) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function closeOutside(e: Event) {
      if (!ref.current?.contains(e.target as Node)) ref.current?.removeAttribute("open");
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, []);

  function close() {
    ref.current?.removeAttribute("open");
    ref.current?.querySelector("summary")?.focus();
  }

  return (
    <details ref={ref} className="relative" onKeyDown={(e) => e.key === "Escape" && close()}>
      <summary
        aria-label={label}
        className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-btn hover:bg-soft-gray/60 [&::-webkit-details-marker]:hidden"
      >
        {trigger}
      </summary>
      <div
        onClick={close}
        className={`card absolute right-0 z-20 mt-xs w-64 p-xs ${wide ? "sm:w-96" : ""}`}
      >
        {children}
      </div>
    </details>
  );
}
