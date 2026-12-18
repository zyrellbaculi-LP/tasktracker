import { strFromU8, unzipSync } from 'fflate'
import readXlsxFile from 'read-excel-file/node'
import { describe, expect, it } from 'vitest'
import { allTasksXlsx, weekXlsx, weekXlsxName, allXlsxName } from '../src/main/export/xlsx'
import type { Task } from '@shared/types'

let nextId = 1
function task(date: string, time: string, over: Partial<Task> = {}): Task {
  return {
    id: nextId++,
    taskName: 'Task',
    type: 'course',
    title: '',
    notes: '',
    date,
    time,
    weekKey: '2026-W51',
    createdAt: '',
    updatedAt: '',
    ...over
  }
}

const WEEK = [
  task('2026-12-14', '09:00', { taskName: 'Storyboard revisions', title: 'Fire Safety – Module 3', notes: 'v2 sent' }),
  task('2026-12-14', '13:30', { taskName: 'Infographic', type: 'assignment', title: 'Q1 one-pager' }),
  task('2026-12-17', '11:10', { taskName: 'Export SCORM', title: 'Data Protection' }),
  task('2026-12-19', '10:00', { taskName: 'Saturday fix', type: 'assignment' })
]

const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d))

async function read(bytes: Uint8Array) {
  return readXlsxFile(Buffer.from(bytes))
}

/** The raw XML of the n-th worksheet, for things the reader doesn't expose. */
const sheetXml = (bytes: Uint8Array, n: number) => strFromU8(unzipSync(bytes)[`xl/worksheets/sheet${n}.xml`]!)

describe('weekXlsx', () => {
  it('names the file after the week', () => {
    expect(weekXlsxName('2026-W51')).toBe('TaskTracker_2026-W51.xlsx')
  })

  it('has a week sheet with a header row and one row per task, in order', async () => {
    const sheets = await read(await weekXlsx('2026-W51', WEEK))
    expect(sheets.map((s) => s.sheet)).toEqual(['Week 51', 'Summary'])
    const [header, ...rows] = sheets[0]!.data
    expect(header).toEqual(['Date', 'Day', 'Time', 'Task Name', 'Type', 'Title', 'Notes'])
    expect(rows).toEqual([
      [utc(2026, 12, 14), 'Monday', '09:00', 'Storyboard revisions', 'Course', 'Fire Safety – Module 3', 'v2 sent'],
      [utc(2026, 12, 14), 'Monday', '13:30', 'Infographic', 'Assignment', 'Q1 one-pager', null],
      [utc(2026, 12, 17), 'Thursday', '11:10', 'Export SCORM', 'Course', 'Data Protection', null],
      [utc(2026, 12, 19), 'Saturday', '10:00', 'Saturday fix', 'Assignment', null, null]
    ])
  })

  it('freezes the header row and makes it bold', async () => {
    const bytes = await weekXlsx('2026-W51', WEEK)
    expect(sheetXml(bytes, 1)).toMatch(/<pane[^>]*ySplit="1"[^>]*state="frozen"/)
    const styles = strFromU8(unzipSync(bytes)['xl/styles.xml']!)
    expect(styles).toMatch(/<b\s*\/>/)
  })

  it('sizes columns to their contents', async () => {
    const xml = sheetXml(await weekXlsx('2026-W51', WEEK), 1)
    const widths = [...xml.matchAll(/<col [^>]*width="([\d.]+)"/g)].map((m) => Number(m[1]))
    expect(widths).toHaveLength(7)
    // "Fire Safety – Module 3" is wider than "Time"
    expect(widths[5]!).toBeGreaterThan(widths[2]!)
  })

  it('has a summary of every day, by type, with totals', async () => {
    const [, summary] = await read(await weekXlsx('2026-W51', WEEK))
    expect(summary!.data).toEqual([
      ['Week 51 · 14 Dec – 20 Dec 2026', null, null, null, null],
      [null, null, null, null, null],
      ['Day', 'Date', 'Course', 'Assignment', 'Total'],
      ['Monday', utc(2026, 12, 14), 1, 1, 2],
      ['Tuesday', utc(2026, 12, 15), 0, 0, 0],
      ['Wednesday', utc(2026, 12, 16), 0, 0, 0],
      ['Thursday', utc(2026, 12, 17), 1, 0, 1],
      ['Friday', utc(2026, 12, 18), 0, 0, 0],
      ['Saturday', utc(2026, 12, 19), 0, 1, 1],
      ['Sunday', utc(2026, 12, 20), 0, 0, 0],
      ['Total', null, 2, 2, 4]
    ])
  })

  it('an empty week still has its headers and a zero summary', async () => {
    const [week, summary] = await read(await weekXlsx('2026-W51', []))
    expect(week!.data).toEqual([['Date', 'Day', 'Time', 'Task Name', 'Type', 'Title', 'Notes']])
    expect(summary!.data.at(-1)).toEqual(['Total', null, 0, 0, 0])
  })

  it('writes text that looks like a formula as plain text', async () => {
    const [week] = await read(await weekXlsx('2026-W51', [task('2026-12-14', '09:00', { taskName: '=HYPERLINK("x")' })]))
    expect(week!.data[1]![3]).toBe('=HYPERLINK("x")')
    expect(sheetXml(await weekXlsx('2026-W51', [task('2026-12-14', '09:00', { taskName: '=1+1' })]), 1)).not.toMatch(/<f>/)
  })
})

describe('allTasksXlsx', () => {
  const ALL = [
    task('2026-11-30', '08:00', { taskName: 'November', weekKey: '2026-W49' }),
    ...WEEK,
    task('2027-01-04', '09:00', { taskName: 'New year', type: 'assignment', weekKey: '2027-W01' })
  ]

  it('names the file with the export date', () => {
    expect(allXlsxName(new Date(2026, 11, 17))).toBe('TaskTracker_all_2026-12-17.xlsx')
  })

  it('has every task with its week, and a summary by month', async () => {
    const sheets = await read(await allTasksXlsx(ALL))
    expect(sheets.map((s) => s.sheet)).toEqual(['All tasks', 'By month'])
    const [header, first, ...rest] = sheets[0]!.data
    expect(header).toEqual(['Date', 'Week', 'Day', 'Time', 'Task Name', 'Type', 'Title', 'Notes'])
    expect(first).toEqual([utc(2026, 11, 30), '2026-W49', 'Monday', '08:00', 'November', 'Course', null, null])
    expect(rest).toHaveLength(5)
    expect(sheets[1]!.data).toEqual([
      ['Month', 'Course', 'Assignment', 'Total'],
      ['November 2026', 1, 0, 1],
      ['December 2026', 2, 2, 4],
      ['January 2027', 0, 1, 1],
      ['Total', 3, 3, 6]
    ])
  })
})
