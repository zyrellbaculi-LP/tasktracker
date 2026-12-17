import { describe, expect, it } from 'vitest'
import { fitDots, popoverPlacement } from '@renderer/lib/calendar'

describe('fitDots', () => {
  // dots are 12px wide with 4px gaps; "+N" needs room for about two dots
  it('shows every dot when they fit', () => {
    expect(fitDots(5, 200)).toEqual({ dots: 5, more: 0 })
    expect(fitDots(0, 200)).toEqual({ dots: 0, more: 0 })
  })

  it('shows as many as fit, then +N', () => {
    // 100px fits 6 dots (6*12 + 5*4 = 92); with 9 tasks, keep room for "+N"
    expect(fitDots(9, 100)).toEqual({ dots: 4, more: 5 })
  })

  it('exactly full is not overflow', () => {
    expect(fitDots(6, 92)).toEqual({ dots: 6, more: 0 })
  })

  it('without a measured width, shows every dot', () => {
    expect(fitDots(12, 0)).toEqual({ dots: 12, more: 0 })
  })

  it('never goes negative in a tiny cell', () => {
    expect(fitDots(5, 20)).toEqual({ dots: 0, more: 5 })
  })
})

describe('popoverPlacement', () => {
  it('opens to the right of Mon–Wed and to the left of Thu–Sun', () => {
    expect(popoverPlacement(0, 0, 5).side).toBe('right')
    expect(popoverPlacement(2, 0, 5).side).toBe('right')
    expect(popoverPlacement(3, 0, 5).side).toBe('left')
    expect(popoverPlacement(6, 0, 5).side).toBe('left')
  })

  it('anchors to the bottom in the last two rows', () => {
    expect(popoverPlacement(0, 2, 5).anchor).toBe('top')
    expect(popoverPlacement(0, 3, 5).anchor).toBe('bottom')
    expect(popoverPlacement(0, 4, 5).anchor).toBe('bottom')
    expect(popoverPlacement(0, 3, 6).anchor).toBe('top')
    expect(popoverPlacement(0, 4, 6).anchor).toBe('bottom')
  })
})
