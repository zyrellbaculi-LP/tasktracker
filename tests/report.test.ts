import { describe, expect, it } from 'vitest'
import { REPORT_CSP, weekPdfName, weekReportHtml } from '../src/main/export/report'
import type { Task } from '@shared/types'

let nextId = 1
function task(date: string, time: string, over: Partial<Task> = {}): Task {
  return { id: nextId++, taskName: 'Task', type: 'course', title: '', notes: '', date, time, weekKey: '2026-W51', createdAt: '', updatedAt: '', ...over }
}

const WEEK = [
  task('2026-12-14', '09:00', { taskName: 'Storyboard revisions', title: 'Fire Safety – Module 3', notes: 'v2 sent' }),
  task('2026-12-14', '13:30', { taskName: 'Infographic', type: 'assignment' }),
  task('2026-12-15', '10:00', { taskName: 'Tuesday 1' }),
  task('2026-12-15', '11:00', { taskName: 'Tuesday 2' }),
  task('2026-12-15', '12:00', { taskName: 'Tuesday 3', type: 'assignment' }),
  task('2026-12-17', '11:10', { taskName: 'Export SCORM' })
]
const GENERATED = new Date(2026, 11, 17, 16, 5)

/** Text content, tags stripped, whitespace collapsed. */
const text = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

describe('weekReportHtml', () => {
  const html = weekReportHtml('2026-W51', WEEK, GENERATED)

  it('names the file after the week', () => {
    expect(weekPdfName('2026-W51')).toBe('TaskTracker_2026-W51.pdf')
  })

  it('is a standalone A4 page that runs no scripts and loads nothing', () => {
    expect(html).toMatch(/^<!doctype html>/i)
    expect(html).toContain(`<meta http-equiv="Content-Security-Policy" content="${REPORT_CSP}">`)
    expect(REPORT_CSP).toBe("default-src 'none'; style-src 'unsafe-inline'; img-src data:")
    expect(html).toContain('@page { size: A4')
    expect(html).not.toMatch(/<script/i)
    expect(html).not.toMatch(/(src|href)="(?!data:)/)
  })

  it('has the logo, the week and when it was made', () => {
    expect(html).toContain('<svg')
    expect(text(html)).toContain('Week 51 report')
    expect(text(html)).toContain('14 Dec – 20 Dec 2026')
    expect(text(html)).toContain('Generated 17 Dec 2026, 16:05')
  })

  it('summarises the week', () => {
    const t = text(html)
    expect(t).toContain('6 Tasks')
    expect(t).toContain('4 Course')
    expect(t).toContain('2 Assignment')
    expect(t).toContain('Busiest day Tuesday · 3')
    expect(t).toContain('Daily average 2.0')
  })

  it('groups the tasks by day, in order, skipping empty days', () => {
    const t = text(html)
    const days = [...t.matchAll(/(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) \d+ Dec · \d+ tasks?/g)].map((m) => m[0])
    expect(days).toEqual(['Monday 14 Dec · 2 tasks', 'Tuesday 15 Dec · 3 tasks', 'Thursday 17 Dec · 1 task'])
    expect(t.indexOf('Storyboard revisions')).toBeLessThan(t.indexOf('Infographic'))
    expect(t).toContain('09:00 Storyboard revisions Course Fire Safety – Module 3 v2 sent')
  })

  it('escapes everything the user typed', () => {
    const evil = weekReportHtml('2026-W51', [task('2026-12-14', '09:00', { taskName: '<img src=x onerror=alert(1)>', title: '"quoted" & <b>', notes: "it's" })], GENERATED)
    expect(evil).not.toContain('<img src=x')
    expect(evil).toContain('&lt;img src=x onerror=alert(1)&gt;')
    expect(evil).toContain('&quot;quoted&quot; &amp; &lt;b&gt;')
    expect(evil).toContain('it&#39;s')
  })

  it('says so when the week is empty', () => {
    const empty = text(weekReportHtml('2026-W51', [], GENERATED))
    expect(empty).toContain('No tasks logged this week.')
    expect(empty).toContain('0 Tasks')
    expect(empty).toContain('Busiest day —')
  })
})

describe('weekReportHtml: prepared by (Phase 11)', () => {
  const PNG = 'data:image/png;base64,iVBORw0KGgo='

  it('names the user with their initial when there is no picture', () => {
    const html = weekReportHtml('2026-W51', [], GENERATED, { name: 'zyzy', avatar: null })
    expect(text(html)).toContain('Prepared by zyzy')
    expect(html).toContain('<span class="avatar initial">Z</span>')
  })

  it('embeds a photo as a data URL image', () => {
    const html = weekReportHtml('2026-W51', [], GENERATED, { name: 'Zyzy', avatar: { kind: 'image', dataUrl: PNG } })
    expect(html).toContain(`<img class="avatar" src="${PNG}" alt="">`)
  })

  it('embeds an animal as an inline SVG data URL, which the CSP allows', () => {
    const html = weekReportHtml('2026-W51', [], GENERATED, { name: 'Zyzy', avatar: { kind: 'animal', id: 'panda' } })
    const src = /<img class="avatar" src="(data:image\/svg\+xml;base64,[^"]+)"/.exec(html)?.[1]
    expect(src).toBeDefined()
    expect(Buffer.from(src!.split(',')[1]!, 'base64').toString()).toContain("aria-label=\"Panda\"")
  })

  it('escapes the name', () => {
    const html = weekReportHtml('2026-W51', [], GENERATED, { name: '<b>Zy</b>', avatar: null })
    expect(html).toContain('Prepared by <b>&lt;b&gt;Zy&lt;/b&gt;</b>')
    expect(html).not.toContain('<b>Zy</b>')
  })
})
