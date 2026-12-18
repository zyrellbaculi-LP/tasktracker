/** The current theme's background decoration, behind the panels (PLAN 8.4). */
import { useMotionPreference } from '../../hooks/useMotionPreference'
import { useTheme } from '../ThemeProvider'
import { KyotoPetals } from './KyotoPetals'
import { SynthGrid } from './SynthGrid'

export function ThemeDecor() {
  const { palette } = useTheme()
  const moving = !useMotionPreference()
  if (palette === 'kyoto') return <KyotoPetals moving={moving} />
  if (palette === 'synth') return <SynthGrid moving={moving} />
  return null
}
