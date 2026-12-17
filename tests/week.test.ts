import { describe, expect, it } from 'vitest'
import { monthGrid, parseIsoDate, toIsoDate, weekKey, weekRange } from '@shared/week'

// Dates are built with the local-time constructor (month is 0-based) so the
// tests mean the same thing in every timezone.
const d = (y: number, m: number, day: number) => new Date(y, m - 1, day)

describe('weekKey', () => {
  it('formats an ordinary date as YYYY-Www', () => {
    expect(weekKey(d(2026, 12, 17))).toBe('2026-W51')
  })

  it('pads single-digit weeks', () => {
    expect(weekKey(d(2027, 1, 4))).toBe('2027-W01')
  })

  it('puts 31 Dec 2026 in week 53 of 2026', () => {
    expect(weekKey(d(2026, 12, 31))).toBe('2026-W53')
  })

  it('puts early January in the previous ISO year when the week started in December', () => {
    expect(weekKey(d(2027, 1, 1))).toBe('2026-W53')
    expect(weekKey(d(2027, 1, 3))).toBe('2026-W53')
  })

  it('puts late December in the next ISO year when that week belongs to it', () => {
    expect(weekKey(d(2024, 12, 30))).toBe('2025-W01')
  })
})

describe('weekRange', () => {
  it('returns Monday to Sunday of the week', () => {
    const { start, end } = weekRange('2026-W51')
    expect(toIsoDate(start)).toBe('2026-12-14')
    expect(toIsoDate(end)).toBe('2026-12-20')
  })

  it('handles a week that crosses the year boundary', () => {
    const { start, end } = weekRange('2026-W53')
    expect(toIsoDate(start)).toBe('2026-12-28')
    expect(toIsoDate(end)).toBe('2027-01-03')
  })

  it('handles week 1 starting in the previous calendar year', () => {
    expect(toIsoDate(weekRange('2025-W01').start)).toBe('2024-12-30')
  })

  it('round-trips with weekKey', () => {
    expect(weekKey(weekRange('2027-W01').start)).toBe('2027-W01')
  })

  it('rejects a week the year does not have', () => {
    expect(() => weekRange('2027-W53')).toThrow(/week/i)
  })

  it('rejects malformed keys', () => {
    expect(() => weekRange('2026-51')).toThrow(/week/i)
    expect(() => weekRange('2026-W00')).toThrow(/week/i)
  })
})

describe('toIsoDate / parseIsoDate', () => {
  it('formats a local date as YYYY-MM-DD', () => {
    expect(toIsoDate(d(2026, 3, 5))).toBe('2026-03-05')
  })

  it('parses YYYY-MM-DD as a local date', () => {
    const parsed = parseIsoDate('2026-12-17')
    expect([parsed.getFullYear(), parsed.getMonth(), parsed.getDate()]).toEqual([2026, 11, 17])
  })

  it('rejects dates that do not exist', () => {
    expect(() => parseIsoDate('2026-02-30')).toThrow(/date/i)
    expect(() => parseIsoDate('17/12/2026')).toThrow(/date/i)
  })
})

describe('monthGrid', () => {
  it('covers December 2026 in 5 Monday-first rows from W49 to W53', () => {
    const grid = monthGrid(2026, 12)
    expect(grid.map((row) => row.weekKey)).toEqual([
      '2026-W49',
      '2026-W50',
      '2026-W51',
      '2026-W52',
      '2026-W53'
    ])
    expect(grid[0]?.week).toBe(49)
    expect(grid[0]?.days[0]?.date).toBe('2026-11-30')
    expect(grid[4]?.days[6]?.date).toBe('2027-01-03')
  })

  it('gives every row 7 consecutive days, Monday to Sunday', () => {
    for (const row of monthGrid(2026, 12)) {
      expect(row.days.map((day) => parseIsoDate(day.date).getDay())).toEqual([1, 2, 3, 4, 5, 6, 0])
    }
  })

  it('marks days outside the month and weekends', () => {
    const [first] = monthGrid(2026, 12)
    expect(first?.days[0]).toMatchObject({ date: '2026-11-30', inMonth: false, weekend: false })
    expect(first?.days[1]).toMatchObject({ date: '2026-12-01', inMonth: true, weekend: false })
    expect(first?.days[5]).toMatchObject({ date: '2026-12-05', weekend: true })
    expect(first?.days[6]).toMatchObject({ date: '2026-12-06', weekend: true })
  })

  it('uses 6 rows when the month needs them (August 2026)', () => {
    const grid = monthGrid(2026, 8)
    expect(grid).toHaveLength(6)
    expect(grid[0]?.days[0]?.date).toBe('2026-07-27')
    expect(grid[5]?.days[6]?.date).toBe('2026-09-06')
  })

  it('uses only 4 rows when the month fills exactly 4 weeks (February 2027)', () => {
    const grid = monthGrid(2027, 2)
    expect(grid).toHaveLength(4)
    expect(grid[0]?.days[0]?.date).toBe('2027-02-01')
    expect(grid[3]?.days[6]?.date).toBe('2027-02-28')
  })

  it('labels January 2027 rows with the ISO week-year, not the calendar year', () => {
    expect(monthGrid(2027, 1)[0]?.weekKey).toBe('2026-W53')
  })

  it('rejects an invalid month', () => {
    expect(() => monthGrid(2026, 13)).toThrow(/month/i)
  })
})
