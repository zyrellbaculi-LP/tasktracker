/**
 * Launch intro (PLAN 7.5): the logo mark scales and turns in while its stroke
 * draws, then the cover fades away, all within 600ms. Shell leaves it out under
 * reduced motion. Decorative, so hidden from assistive technology.
 */
import { motion } from 'framer-motion'
import { LogoMark } from '../components/Logo'

/** How long the mark animates; the cover then fades for the remaining 100ms. */
export const SPLASH_MS = 500
export const SPLASH_FADE_MS = 100

export function Splash() {
  return (
    <motion.div
      data-splash
      aria-hidden="true"
      className="fixed inset-x-0 top-9 bottom-0 z-50 grid place-items-center bg-bg"
      initial={false}
      exit={{ opacity: 0, transition: { duration: SPLASH_FADE_MS / 1000 } }}
    >
      <LogoMark size={96} intro />
    </motion.div>
  )
}
