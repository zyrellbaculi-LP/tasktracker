/**
 * Logo mark (PLAN section 8.5): a checkmark whose stroke keeps going as a brainwave.
 * Tile is --ac, stroke is --acx, radius about 27% of the size.
 * With `intro`, it plays the launch animation (PLAN 7.5): the tile scales 0.8→1 and
 * turns −8°→0 while the stroke draws, in 500ms.
 */
import { motion } from 'framer-motion'

interface LogoMarkProps {
  size?: number
  glow?: boolean
  intro?: boolean
}

const EASE = [0.2, 0.8, 0.2, 1] as const
const INTRO = { duration: 0.5, ease: EASE }

export function LogoMark({ size = 40, glow = true, intro = false }: LogoMarkProps) {
  const strokeWidth = size <= 16 ? 3.4 : size <= 32 ? 3 : 2.6
  return (
    <motion.span
      aria-hidden="true"
      className={`gold inline-grid shrink-0 place-items-center bg-ac text-acx ${glow ? 'shadow-[0_4px_14px_var(--sh)]' : ''}`}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.27) }}
      initial={intro ? { scale: 0.8, rotate: -8 } : false}
      animate={{ scale: 1, rotate: 0 }}
      transition={INTRO}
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
        <motion.path
          d="M3.5 12.5 8 17l4.5-8.5L15 13l5.5-8.5"
          initial={intro ? { pathLength: 0 } : false}
          animate={{ pathLength: 1 }}
          transition={INTRO}
        />
      </svg>
    </motion.span>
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
