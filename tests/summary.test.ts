import { describe, expect, it } from 'vitest'
import { dateChipLabel, weekRangeLabel, weekStripLabel } from '@renderer/lib/format'
import { summariseWeek } from '@renderer/lib/weekSummary'

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day)

describe('format', () => {
  it('date chip reads like the mockup', () => {
    expect(dateChipLabel(d(2026, 12, 17))).toBe('Thu 17 Dec 2026 · Week 51')
  })

  it('date chip uses the ISO week across the new year', () => {
    expect(dateChipLabel(d(2027, 1, 1))).toBe('Fri 1 Jan 2027 · Week 53')
  })

  it('week strip label: one month, upper case', () => {
    expect(weekStripLabel('2026-W51')).toBe('THIS WEEK · 14–20 DEC')
  })

  it('week strip label: a week spanning two months', () => {
    expect(weekStripLabel('2026-W53')).toBe('THIS WEEK · 28 DEC – 3 JAN')
  })

  it('week range label for the summary card', () => {
    expect(weekRangeLabel('2026-W51')).toBe('14 Dec – 20 Dec')
    expect(weekRangeLabel('2026-W53')).toBe('28 Dec – 3 Jan')
  })
})

describe('summariseWeek', () => {
  const counts = {
    '2026-12-14': { course: 3, assignment: 1 },
    '2026-12-15': { course: 4, assignment: 2 },
    '2026-12-16': { course: 2, assignment: 1 },
    '2026-12-17': { course: 2, assignment: 1 },
    '2026-12-19': { course: 0, assignment: 2 },
    '2026-12-21': { course: 9, assignment: 9 } // next week: ignored
  }

  it('lists all seven days, Monday first, with per-type counts', () => {
    const week = summariseWeek('2026-W51', counts)
    expect(week.days.map((day) => day.date)).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20'
    ])
    expect(week.days[1]).toMatchObject({ short: 'Tue', long: 'Tuesday', course: 4, assignment: 2, total: 6, weekend: false })
    expect(week.days[4]).toMatchObject({ short: 'Fri', total: 0 })
    expect(week.days[5]).toMatchObject({ short: 'Sat', weekend: true, total: 2 })
  })

  it('totals count all seven days, weekend included', () => {
    expect(summariseWeek('2026-W51', counts)).toMatchObject({ total: 18, course: 11, assignment: 7 })
  })

  it('finds the busiest day, earliest on a tie', () => {
    expect(summariseWeek('2026-W51', counts).busiest).toMatchObject({ long: 'Tuesday', total: 6 })
    const tie = { '2026-12-14': { course: 2, assignment: 0 }, '2026-12-16': { course: 1, assignment: 1 } }
    expect(summariseWeek('2026-W51', tie).busiest?.long).toBe('Monday')
  })

  it('daily average divides by the days that have tasks', () => {
    expect(summariseWeek('2026-W51', counts).dailyAverage).toBeCloseTo(18 / 5)
  })

  it('an empty week has no busiest day and a zero average', () => {
    expect(summariseWeek('2026-W51', {})).toMatchObject({ total: 0, busiest: null, dailyAverage: 0 })
  })
})
