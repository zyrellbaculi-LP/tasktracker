/**
 * Theme state (PLAN 8.2 and 9). Resolves palette + mode (+ Windows' light/dark when
 * the mode is Match Windows) into one class on <html>, keeps the native title bar in
 * step, and plays the circular reveal from the control that changed the theme.
 */
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { isDarkTheme, resolveThemeClass, toggledMode, type ThemeClass } from '@shared/theme'
import type { Palette, ThemeMode } from '@shared/types'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useMotionPreference } from '../hooks/useMotionPreference'
import { useSettings } from '../hooks/useSettings'

/** Where a theme change was triggered, in viewport pixels: the reveal grows from here. */
export interface Origin {
  x: number
  y: number
}

interface ThemeContextValue {
  themeClass: ThemeClass
  palette: Palette
  mode: ThemeMode
  isDark: boolean
  /** False for Synthwave, which is dark only. */
  canToggle: boolean
  setPalette(palette: Palette, origin?: Origin): Promise<void>
  setMode(mode: ThemeMode, origin?: Origin): Promise<void>
  /** The header button: flip light/dark within the palette (PLAN 7.1). */
  toggle(origin?: Origin): Promise<void>
}

/** main.tsx reads this before the first render so the app opens in the right theme. */
export const THEME_STORAGE_KEY = 'tasktracker.themeClass'
const REVEAL_MS = 500
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)'

const ThemeContext = createContext<ThemeContextValue | null>(null)

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { ready: Promise<void> }
}

/** Grows the new theme in a circle from `origin` (View Transitions API). */
function playReveal(ready: Promise<void>, { x, y }: Origin): void {
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  ready
    .then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: REVEAL_MS, easing: EASE, pseudoElement: '::view-transition-new(root)' }
      )
    })
    .catch(() => undefined)
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { settings, update } = useSettings()
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
  const reducedMotion = useMotionPreference()
  const palette = settings['theme.palette']
  const mode = settings['theme.mode']
  const themeClass = resolveThemeClass(palette, mode, systemDark)

  // Layout effect: the class must be on <html> before the browser paints.
  useLayoutEffect(() => {
    document.documentElement.className = themeClass
    localStorage.setItem(THEME_STORAGE_KEY, themeClass)
  }, [themeClass])

  useEffect(() => {
    window.api.system.setTitleBarTheme(themeClass).catch(() => undefined)
  }, [themeClass])

  /** Runs a theme change, with the circular reveal when motion is allowed. */
  const change = useCallback(
    (run: () => Promise<void>, origin?: Origin): Promise<void> => {
      const doc = document as ViewTransitionDocument
      const startViewTransition = doc.startViewTransition?.bind(doc)
      if (reducedMotion || !origin || !startViewTransition) return run()
      return new Promise<void>((resolve, reject) => {
        const transition = startViewTransition(() => {
          // flushSync so the new theme is in the DOM when the browser snapshots it.
          let saved: Promise<void> = Promise.resolve()
          flushSync(() => {
            saved = run()
          })
          saved.then(resolve, reject)
        })
        playReveal(transition.ready, origin)
      })
    },
    [reducedMotion]
  )

  const value = useMemo<ThemeContextValue>(
    () => ({
      themeClass,
      palette,
      mode,
      isDark: isDarkTheme(palette, mode, systemDark),
      canToggle: palette !== 'synth',
      setPalette: (next, origin) => change(() => update('theme.palette', next), origin),
      setMode: (next, origin) => change(() => update('theme.mode', next), origin),
      toggle: (origin) => {
        const next = toggledMode(palette, mode, systemDark)
        return next ? change(() => update('theme.mode', next), origin) : Promise.resolve()
      }
    }),
    [themeClass, palette, mode, systemDark, change, update]
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>')
  return value
}
