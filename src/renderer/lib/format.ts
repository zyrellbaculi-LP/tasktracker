/** Display labels for dates and weeks (PLAN 7.2 and 7.3). */
import { format, getISOWeek } from 'date-fns'
import { weekRange } from '@shared/week'

/** "Thu 17 Dec 2026 · Week 51" for the Today form's date chip. */
export function dateChipLabel(date: Date): string {
  return `${format(date, 'EEE d MMM yyyy')} · Week ${getISOWeek(date)}`
}

/** "14–20 Dec", or "28 Dec – 3 Jan" when the week spans two months. */
function compactRange(key: string): string {
  const { start, end } = weekRange(key)
  return start.getMonth() === end.getMonth()
    ? `${format(start, 'd')}–${format(end, 'd MMM')}`
    : `${format(start, 'd MMM')} – ${format(end, 'd MMM')}`
}

/** "THIS WEEK · 14–20 DEC" for the Today week strip. */
export function weekStripLabel(key: string): string {
  return `THIS WEEK · ${compactRange(key)}`.toUpperCase()
}

/** "14 Dec – 20 Dec" for the History weekly summary. */
export function weekRangeLabel(key: string): string {
  const { start, end } = weekRange(key)
  return `${format(start, 'd MMM')} – ${format(end, 'd MMM')}`
}
