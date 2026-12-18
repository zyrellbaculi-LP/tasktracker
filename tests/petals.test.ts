import { describe, expect, it } from 'vitest'
import { PETAL_COUNT, petalLayout } from '../src/renderer/lib/petals'

describe('petalLayout (PLAN 8.4)', () => {
  const petals = petalLayout()

  it('makes about 8 petals', () => {
    expect(PETAL_COUNT).toBe(8)
    expect(petals).toHaveLength(8)
  })

  it('spreads them across the width', () => {
    const lefts = petals.map((p) => p.left).sort((a, b) => a - b)
    expect(lefts[0]!).toBeLessThan(15)
    expect(lefts.at(-1)!).toBeGreaterThan(85)
    for (let i = 1; i < lefts.length; i++) expect(lefts[i]! - lefts[i - 1]!).toBeGreaterThan(5)
  })

  it('loops each one over 9–15s from a different starting point', () => {
    for (const p of petals) {
      expect(p.duration).toBeGreaterThanOrEqual(9)
      expect(p.duration).toBeLessThanOrEqual(15)
      // A negative delay starts the loop part-way through, so they don't fall in step.
      expect(p.delay).toBeLessThanOrEqual(0)
      expect(p.delay).toBeGreaterThan(-p.duration)
    }
    expect(new Set(petals.map((p) => p.delay.toFixed(2))).size).toBe(8)
  })

  it('is the same every time (no layout jump between renders)', () => {
    expect(petalLayout()).toEqual(petals)
  })
})
