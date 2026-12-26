/** Line-drawn house and garden for the sign-in panel. Decorative. */
export default function HouseIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 110"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 104H316" />
      <path d="M116 104V36H204V104M108 36 122 14H198L212 36ZM150 14V6H164V14" />
      <path d="M80 104V62H116M204 62H240V104M76 62H116M204 62H244" />
      <path d="M150 104V74H170V104M130 48H140V60H130ZM155 48H165V60H155ZM180 48H190V60H180Z" />
      <path d="M92 76H102V88H92ZM218 76H228V88H218Z" />
      <path d="M30 104V56M30 80 22 70M30 72 38 62M30 24C16 34 12 52 14 66 16 80 24 84 30 84 36 84 44 80 46 66 48 52 44 34 30 24Z" />
      <path d="M58 104V66M58 44C48 54 46 66 47 74 48 84 54 88 58 88 62 88 68 84 69 74 70 66 68 54 58 44Z" />
      <path d="M264 104V66M264 40C254 50 251 64 252 74 253 84 260 88 264 88 268 88 275 84 276 74 277 64 274 50 264 40Z" />
      <path d="M294 104V56M294 80 286 70M294 28C281 38 278 54 280 66 282 80 289 84 294 84 299 84 306 80 308 66 310 54 307 38 294 28Z" />
    </svg>
  );
}
