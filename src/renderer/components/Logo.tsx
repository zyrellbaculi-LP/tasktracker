/**
 * Logo mark (PLAN section 8.5): a checkmark whose stroke keeps going as a brainwave.
 * Tile is --ac, stroke is --acx, radius about 27% of the size.
 */
interface LogoMarkProps {
  size?: number
  glow?: boolean
}

export function LogoMark({ size = 40, glow = true }: LogoMarkProps) {
  const strokeWidth = size <= 16 ? 3.4 : size <= 32 ? 3 : 2.6
  return (
    <span
      aria-hidden="true"
      className="gold inline-grid shrink-0 place-items-center bg-ac text-acx"
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.27),
        boxShadow: glow ? '0 4px 14px var(--sh)' : undefined
      }}
    >
      <svg
        viewBox="0 0 24 24"
        width={size * 0.62}
        height={size * 0.62}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3.5 12.5 8 17l4.5-8.5L15 13l5.5-8.5" />
      </svg>
    </span>
  )
}

export function Wordmark() {
  return (
    <div className="leading-tight">
      <h1 aria-label="TaskTracker" className="m-0 font-display text-[21px] font-bold tracking-[-0.02em] text-tx">
        Task<span className="text-ac">Tracker</span>
      </h1>
      <div className="text-xs text-mt">Powered by Brainwave BPO Inc.</div>
    </div>
  )
}
