import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { THEME_CHROME, THEME_CLASSES, resolveThemeClass, toggledMode } from '@shared/theme'

describe('resolveThemeClass', () => {
  it.each([
    ['indigo', 'dark', false, 'indigo-d'],
    ['indigo', 'light', true, 'indigo-l'],
    ['kyoto', 'light', true, 'kyoto-l'],
    ['kyoto', 'dark', false, 'kyoto-d'],
    ['indigo', 'system', true, 'indigo-d'],
    ['indigo', 'system', false, 'indigo-l'],
    ['kyoto', 'system', true, 'kyoto-d'],
    ['kyoto', 'system', false, 'kyoto-l'],
    ['synth', 'light', false, 'synth'],
    ['synth', 'system', false, 'synth']
  ] as const)('%s + %s (Windows dark: %s) is %s', (palette, mode, systemDark, expected) => {
    expect(resolveThemeClass(palette, mode, systemDark)).toBe(expected)
  })
})

describe('toggledMode (theme button)', () => {
  it('flips an explicit mode', () => {
    expect(toggledMode('indigo', 'dark', false)).toBe('light')
    expect(toggledMode('kyoto', 'light', true)).toBe('dark')
  })

  it('under Match Windows, switches to the opposite of what is showing', () => {
    expect(toggledMode('indigo', 'system', true)).toBe('light')
    expect(toggledMode('indigo', 'system', false)).toBe('dark')
  })

  it('does nothing for Synthwave, which is dark only', () => {
    expect(toggledMode('synth', 'dark', false)).toBeNull()
  })
})

// ---- themes.css is the source of truth for colours; check it from here ----

const css = readFileSync('src/renderer/theme/themes.css', 'utf8')

/** Reads every `--token: value;` inside the `.className { … }` block. */
function tokens(className: string): Record<string, string> {
  const block = new RegExp(`\\.${className}\\s*\\{([^}]*)\\}`).exec(css)?.[1]
  if (!block) throw new Error(`No .${className} block in themes.css`)
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]!.trim()]))
}

type Rgb = [number, number, number]
const hex = (value: string): Rgb => {
  const m = /^#([0-9a-f]{6})$/i.exec(value)
  if (!m) throw new Error(`Not a 6-digit hex colour: ${value}`)
  const n = parseInt(m[1]!, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
/** rgba(r, g, b, a) composited over an opaque background. */
const over = (rgba: string, background: Rgb): Rgb => {
  const m = /^rgba\(([^)]+)\)$/.exec(rgba)
  if (!m) throw new Error(`Not rgba(): ${rgba}`)
  const [r, g, b, a] = m[1]!.split(',').map(Number) as [number, number, number, number]
  return [r, g, b].map((c, i) => Math.round(c * a + background[i]! * (1 - a))) as Rgb
}
const luminance = (rgb: Rgb) => {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

describe('themes.css', () => {
  it('defines all five theme classes', () => {
    for (const cls of THEME_CLASSES) expect(() => tokens(cls)).not.toThrow()
  })

  it.each(THEME_CLASSES)('%s: title bar colours in THEME_CHROME match --bg and --tx', (cls) => {
    const t = tokens(cls)
    expect(THEME_CHROME[cls].bg.toLowerCase()).toBe(t['bg'])
    expect(THEME_CHROME[cls].tx.toLowerCase()).toBe(t['tx'])
  })

  // PLAN 8.2: every text pair meets WCAG AA (4.5:1). The accent on its own is
  // only used for large text (wordmark) and non-text marks, so it needs 3:1.
  it.each(THEME_CLASSES)('%s: text pairs meet WCAG AA', (cls) => {
    const t = tokens(cls)
    const c = (name: string) => hex(t[name]!)
    const pairs: [string, Rgb, Rgb, number][] = [
      ['tx on bg', c('tx'), c('bg'), 4.5],
      ['tx on sf', c('tx'), c('sf'), 4.5],
      ['tx on sf2', c('tx'), c('sf2'), 4.5],
      ['mt on bg', c('mt'), c('bg'), 4.5],
      ['mt on sf', c('mt'), c('sf'), 4.5],
      ['mt on sf2', c('mt'), c('sf2'), 4.5],
      ['acx on ac', c('acx'), c('ac'), 4.5],
      ['er on sf', c('er'), c('sf'), 4.5],
      ['co on its tint', c('co'), over(t['cob']!, c('sf')), 4.5],
      ['as on its tint', c('as'), over(t['asb']!, c('sf')), 4.5],
      ['co on sf', c('co'), c('sf'), 4.5],
      ['as on sf', c('as'), c('sf'), 4.5],
      ['ac on sf (large text)', c('ac'), c('sf'), 3],
      ['ac on bg (large text)', c('ac'), c('bg'), 3]
    ]
    const failures = pairs
      .map(([label, fg, bg, min]) => ({ label, ratio: contrast(fg, bg), min }))
      .filter(({ ratio, min }) => ratio < min)
      .map(({ label, ratio, min }) => `${label}: ${ratio.toFixed(2)} < ${min}`)
    expect(failures).toEqual([])
  })
})
