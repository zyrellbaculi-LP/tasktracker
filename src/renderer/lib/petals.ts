/**
 * Where the Kyoto falling petals start and how fast they fall (PLAN 8.4): spread
 * across the width, 9–15s loops, each starting part-way through its loop. Fixed
 * pseudo-random values, so the layout is the same on every render.
 */
export const PETAL_COUNT = 8

export interface Petal {
  /** Horizontal position, % of the window width. */
  left: number
  /** Start height, px from the top. */
  top: number
  /** Seconds per loop. */
  duration: number
  /** Negative: how far into its loop the petal starts. */
  delay: number
  /** Size scale around the 18px petal. */
  scale: number
}

/** Small deterministic generator (LCG), good enough for decoration. */
function random(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

export function petalLayout(count = PETAL_COUNT, seed = 17): Petal[] {
  const next = random(seed)
  const slot = 100 / count
  return Array.from({ length: count }, (_, i) => {
    const duration = 9 + next() * 6
    return {
      // One petal per slot, jittered inside the middle of it, so they never bunch up.
      left: Math.round((slot * i + slot * (0.2 + next() * 0.6)) * 10) / 10,
      top: Math.round(-40 + next() * 160),
      duration: Math.round(duration * 100) / 100,
      delay: -Math.round(next() * duration * 0.95 * 100) / 100,
      scale: Math.round((0.75 + next() * 0.5) * 100) / 100
    }
  })
}
