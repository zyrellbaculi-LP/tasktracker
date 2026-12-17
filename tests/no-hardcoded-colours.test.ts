import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// PLAN 8.2: "Never hard-code theme colours in components." Colours live only in
// src/renderer/theme/; everything else must use the CSS variables / Tailwind tokens.
const RENDERER = 'src/renderer'
const ALLOWED_DIR = join(RENDERER, 'theme')
const COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/gi

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return path === ALLOWED_DIR ? [] : sourceFiles(path)
    return /\.(tsx?|css|html)$/.test(entry.name) ? [path] : []
  })
}

describe('renderer colours', () => {
  it('has no hard-coded colours outside src/renderer/theme', () => {
    const offenders = sourceFiles(RENDERER).flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, i) => {
          const code = line.replace(/\/\/.*$|\/\*.*?\*\//g, '')
          const hits = code.match(COLOUR)
          return hits ? [`${relative('.', file)}:${i + 1} ${hits.join(' ')}`] : []
        })
    )
    expect(offenders).toEqual([])
  })
})
