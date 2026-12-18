/**
 * Excel exports (PLAN 10): one week, or every task. Values are written as typed
 * cells (dates as dates, counts as numbers, text as text, never as formulas).
 */
import { format, getISOWeek } from 'date-fns'
import writeXlsxFile, { type Cell, type FileContent, type Row, type Sheet } from 'write-excel-file/universal-single-thread'
import type { Task, TypeCounts } from '@shared/types'
import { parseIsoDate, weekRange } from '@shared/week'
import { summariseWeek } from '@shared/weekSummary'


const TYPE_LABEL: Record<Task['type'], string> = { course: 'Course', assignment: 'Assignment' }
const DATE_FORMAT = 'dd mmm yyyy'
/** Width of a date cell formatted as above, in characters. */
const DATE_WIDTH = 11
const MIN_WIDTH = 6
const MAX_WIDTH = 60

export const weekXlsxName = (weekKey: string) => `TaskTracker_${weekKey}.xlsx`
export const allXlsxName = (date: Date) => `TaskTracker_all_${format(date, 'yyyy-MM-dd')}.xlsx`

/** A calendar date as an Excel date cell (Excel dates carry no time zone, so use UTC midnight). */
function excelDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(y, m - 1, d))
}

const text = (value: string): Cell => (value === '' ? null : { value, type: String })
const bold = (value: string): Cell => ({ value, type: String, fontWeight: 'bold' })
const header = (labels: string[]): Row => labels.map(bold)

const dayName = (iso: string) => format(parseIsoDate(iso), 'EEEE')

const byDateTime = (a: Task, b: Task) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.id - b.id

/** Column widths that fit each column's longest value. */
function columnWidths(rows: Row[]): { width: number }[] {
  const widths: number[] = []
  for (const row of rows) {
    row.forEach((cell, i) => {
      const value = cell !== null && typeof cell === 'object' && !(cell instanceof Date) ? cell.value : cell
      const length = value instanceof Date ? DATE_WIDTH : value == null ? 0 : String(value).length
      widths[i] = Math.max(widths[i] ?? MIN_WIDTH, Math.min(length + 2, MAX_WIDTH))
    })
  }
  return widths.map((width) => ({ width }))
}

function sheet(name: string, data: Row[], options: { frozenHeader?: boolean } = {}): Sheet<FileContent> {
  return {
    sheet: name,
    data,
    columns: columnWidths(data),
    dateFormat: DATE_FORMAT,
    ...(options.frozenHeader ? { stickyRowsCount: 1 } : {})
  }
}

async function toBytes(sheets: Sheet<FileContent>[]): Promise<Uint8Array> {
  const buffer = await writeXlsxFile(sheets).toArrayBuffer()
  return new Uint8Array(buffer)
}

function countsByDate(tasks: Task[]): Record<string, TypeCounts> {
  const counts: Record<string, TypeCounts> = {}
  for (const task of tasks) {
    const day = (counts[task.date] ??= { course: 0, assignment: 0 })
    day[task.type] += 1
  }
  return counts
}

/** "Week 51 · 14 Dec – 20 Dec 2026" */
export function weekTitle(weekKey: string): string {
  const { start, end } = weekRange(weekKey)
  return `Week ${getISOWeek(start)} · ${format(start, 'd MMM')} – ${format(end, 'd MMM yyyy')}`
}

/** The week's tasks, then a Summary sheet with every day by type. */
export async function weekXlsx(weekKey: string, tasks: Task[]): Promise<Uint8Array> {
  const rows: Row[] = [
    header(['Date', 'Day', 'Time', 'Task Name', 'Type', 'Title', 'Notes']),
    ...[...tasks].sort(byDateTime).map((task): Row => [
      excelDate(task.date),
      dayName(task.date),
      task.time,
      text(task.taskName),
      TYPE_LABEL[task.type],
      text(task.title),
      text(task.notes)
    ])
  ]

  const summary = summariseWeek(weekKey, countsByDate(tasks))
  const summaryRows: Row[] = [
    [bold(weekTitle(weekKey))],
    [null],
    header(['Day', 'Date', 'Course', 'Assignment', 'Total']),
    ...summary.days.map((day): Row => [day.long, excelDate(day.date), day.course, day.assignment, day.total]),
    [bold('Total'), null, summary.course, summary.assignment, summary.total]
  ]

  return toBytes([
    sheet(`Week ${getISOWeek(weekRange(weekKey).start)}`, rows, { frozenHeader: true }),
    sheet('Summary', summaryRows)
  ])
}

/** Every task with its week, then a By month sheet. */
export async function allTasksXlsx(tasks: Task[]): Promise<Uint8Array> {
  const sorted = [...tasks].sort(byDateTime)
  const rows: Row[] = [
    header(['Date', 'Week', 'Day', 'Time', 'Task Name', 'Type', 'Title', 'Notes']),
    ...sorted.map((task): Row => [
      excelDate(task.date),
      task.weekKey,
      dayName(task.date),
      task.time,
      text(task.taskName),
      TYPE_LABEL[task.type],
      text(task.title),
      text(task.notes)
    ])
  ]

  const months = new Map<string, TypeCounts>()
  for (const task of sorted) {
    const label = format(parseIsoDate(task.date), 'MMMM yyyy')
    const month = months.get(label) ?? { course: 0, assignment: 0 }
    month[task.type] += 1
    months.set(label, month)
  }
  const course = sorted.filter((task) => task.type === 'course').length
  const assignment = sorted.length - course
  const monthRows: Row[] = [
    header(['Month', 'Course', 'Assignment', 'Total']),
    ...[...months].map(([label, c]): Row => [label, c.course, c.assignment, c.course + c.assignment]),
    [bold('Total'), course, assignment, sorted.length]
  ]

  return toBytes([sheet('All tasks', rows, { frozenHeader: true }), sheet('By month', monthRows)])
}
