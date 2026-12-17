import { useMediaQuery } from './useMediaQuery'
import { useSettings } from './useSettings'

/**
 * True when motion should be reduced (PLAN section 9): Windows "Show animations"
 * is off, or Settings → Animations is off.
 */
export function useMotionPreference(): boolean {
  const osReduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const { settings } = useSettings()
  return osReduced || !settings['behaviour.animations']
}
