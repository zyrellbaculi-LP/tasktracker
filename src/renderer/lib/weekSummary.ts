/**
 * One week's numbers for the Today week strip and the History weekly summary
 * (PLAN 7.2, 7.3). Totals count all seven days; the bar charts show Mon–Fri.
 */
import { addDays, format } from 'date-fns'
import type { TypeCounts } from '@shared/types'
import { toIsoDate, weekRange } from '@shared/week'

export interface DaySummary {
  date: string
  /** "Mon" */
  short: string
  /** "Monday" */
  long: string
  course: number
  assignment: number
  total: number
  weekend: boolean
}

export interface WeekSummary {
  weekKey: string
  /** Monday to Sunday. */
  days: DaySummary[]
  total: number
  course: number
  assignment: number
  /** The day with the most tasks (earliest on a tie), or null for an empty week. */
  busiest: DaySummary | null
  /** Total divided by the days that have tasks. */
  dailyAverage: number
}

export function summariseWeek(weekKey: string, counts: Record<string, TypeCounts>): WeekSummary {
  const { start } = weekRange(weekKey)
  const days = Array.from({ length: 7 }, (_, i): DaySummary => {
    const day = addDays(start, i)
    const date = toIsoDate(day)
    const { course = 0, assignment = 0 } = counts[date] ?? {}
    return {
      date,
      short: format(day, 'EEE'),
      long: format(day, 'EEEE'),
      course,
      assignment,
      total: course + assignment,
      weekend: i >= 5
    }
  })

  const course = days.reduce((sum, day) => sum + day.course, 0)
  const assignment = days.reduce((sum, day) => sum + day.assignment, 0)
  const total = course + assignment
  const activeDays = days.filter((day) => day.total > 0).length
  const busiest = days.reduce<DaySummary | null>(
    (best, day) => (day.total > 0 && (!best || day.total > best.total) ? day : best),
    null
  )

  return {
    weekKey,
    days,
    total,
    course,
    assignment,
    busiest,
    dailyAverage: activeDays === 0 ? 0 : total / activeDays
  }
}
