/**
 * Week math (PLAN section 5). Pure functions, shared by the main process (to stamp
 * week_key on save) and the renderer (calendar, summaries). Weeks are ISO weeks,
 * Monday to Sunday. Dates are local calendar days written as 'YYYY-MM-DD'.
 */
import {
  addDays,
  eachWeekOfInterval,
  endOfMonth,
  format,
  getISOWeek,
  getISOWeekYear,
  getISOWeeksInYear,
  isValid,
  parse,
  startOfISOWeek
} from 'date-fns'

export interface WeekRange {
  /** Monday, 00:00 local time. */
  start: Date
  /** Sunday, 00:00 local time. */
  end: Date
}

export interface GridDay {
  /** 'YYYY-MM-DD' */
  date: string
  /** False for the leading/trailing days that belong to the neighbouring months. */
  inMonth: boolean
  /** Saturday or Sunday. */
  weekend: boolean
}

export interface GridRow {
  /** ISO week key, e.g. '2026-W51'. */
  weekKey: string
  /** ISO week number, e.g. 51. */
  week: number
  /** Monday to Sunday. */
  days: GridDay[]
}

const WEEK_KEY = /^(\d{4})-W(\d{2})$/
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** ISO week key for a date: `2026-W51`. */
export function weekKey(date: Date): string {
  return `${getISOWeekYear(date)}-W${String(getISOWeek(date)).padStart(2, '0')}`
}

/** Monday and Sunday of an ISO week key. Throws on a malformed or non-existent week. */
export function weekRange(key: string): WeekRange {
  const match = WEEK_KEY.exec(key)
  if (!match) throw new Error(`Invalid week key: ${key}`)
  const year = Number(match[1])
  const week = Number(match[2])
  // 4 January is always in ISO week 1.
  const jan4 = new Date(year, 0, 4)
  if (week < 1 || week > getISOWeeksInYear(jan4)) {
    throw new Error(`Invalid week key: ${key} (${year} has ${getISOWeeksInYear(jan4)} weeks)`)
  }
  const start = addDays(startOfISOWeek(jan4), (week - 1) * 7)
  return { start, end: addDays(start, 6) }
}

/** Local calendar date as 'YYYY-MM-DD'. */
export function toIsoDate(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

/** 'YYYY-MM-DD' to a local Date at 00:00. Throws if the date does not exist. */
export function parseIsoDate(iso: string): Date {
  const date = ISO_DATE.test(iso) ? parse(iso, 'yyyy-MM-dd', new Date(2000, 0, 1)) : new Date(NaN)
  if (!isValid(date) || toIsoDate(date) !== iso) throw new Error(`Invalid date: ${iso}`)
  return date
}

/**
 * Calendar rows for a month (month is 1-12): every ISO week that touches the
 * month, Monday first. That is 4 to 6 rows.
 */
export function monthGrid(year: number, month: number): GridRow[] {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error(`Invalid month: ${month}`)
  }
  const first = new Date(year, month - 1, 1)
  const mondays = eachWeekOfInterval({ start: first, end: endOfMonth(first) }, { weekStartsOn: 1 })

  return mondays.map((monday) => ({
    weekKey: weekKey(monday),
    week: getISOWeek(monday),
    days: Array.from({ length: 7 }, (_, i) => {
      const day = addDays(monday, i)
      return {
        date: toIsoDate(day),
        inMonth: day.getMonth() === month - 1,
        weekend: i >= 5
      }
    })
  }))
}
