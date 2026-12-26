/** Champagne dunes closing the sidebar and the sign-in panel. Decorative. */
export default function Wave({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 256 96" preserveAspectRatio="none" className={className} aria-hidden="true">
      <path
        d="M0 4 C70 -6 120 30 180 38 C215 42 240 36 256 30 V96 H0Z"
        className="fill-champagne"
      />
      <path d="M0 54 C60 44 120 52 170 66 C205 76 235 70 256 62 V96 H0Z" fill="#F2D5A6" />
    </svg>
  );
}
