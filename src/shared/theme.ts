/**
 * Theme resolution (PLAN 8.2 and 7.1). A palette plus a mode resolves to exactly one
 * of five classes that ThemeProvider puts on <html>. Synthwave is dark only.
 */
import type { Palette, ThemeMode } from './types'

export const THEME_CLASSES = ['indigo-d', 'indigo-l', 'kyoto-l', 'kyoto-d', 'synth'] as const
export type ThemeClass = (typeof THEME_CLASSES)[number]

/**
 * Window background and title bar symbol colours per theme (--bg and --tx), for the
 * main process, which can't read CSS. A test keeps these in step with themes.css.
 */
export const THEME_CHROME: Readonly<Record<ThemeClass, { bg: string; tx: string }>> = {
  'indigo-d': { bg: '#0e1120', tx: '#eef0fa' },
  'indigo-l': { bg: '#f3f4f9', tx: '#151829' },
  'kyoto-l': { bg: '#fff5f7', tx: '#3a1f2b' },
  'kyoto-d': { bg: '#1a1220', tx: '#fbeff3' },
  synth: { bg: '#0d0221', tx: '#fff2ff' }
}

export const isThemeClass = (value: unknown): value is ThemeClass =>
  typeof value === 'string' && (THEME_CLASSES as readonly string[]).includes(value)

/** True when the resolved theme is a dark one. */
export function isDarkTheme(palette: Palette, mode: ThemeMode, systemDark: boolean): boolean {
  if (palette === 'synth') return true
  return mode === 'system' ? systemDark : mode === 'dark'
}

export function resolveThemeClass(palette: Palette, mode: ThemeMode, systemDark: boolean): ThemeClass {
  if (palette === 'synth') return 'synth'
  const dark = isDarkTheme(palette, mode, systemDark)
  return `${palette}-${dark ? 'd' : 'l'}`
}

/**
 * What the header's theme button switches to: the opposite of what's showing, saved
 * as an explicit mode (also under Match Windows). Null for Synthwave.
 */
export function toggledMode(palette: Palette, mode: ThemeMode, systemDark: boolean): 'light' | 'dark' | null {
  if (palette === 'synth') return null
  return isDarkTheme(palette, mode, systemDark) ? 'light' : 'dark'
}
