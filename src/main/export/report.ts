/**
 * The weekly PDF report (PLAN 10): a self-contained HTML page that the main process
 * prints to PDF in a hidden, script-less window. Everything the user typed is
 * escaped, and the page's CSP lets it load nothing.
 */
import { format, getISOWeek } from 'date-fns'
import { initialOf, type Avatar } from '@shared/profile'
import type { Task, TypeCounts } from '@shared/types'
import { parseIsoDate, weekRange } from '@shared/week'
import { summariseWeek } from '@shared/weekSummary'
import { ANIMAL_SVG } from './animalSvgs'

/** Who the report is for: shown as "Prepared by" with their avatar. */
export interface ReportProfile {
  name: string
  avatar: Avatar
}

export const REPORT_CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:"

export const weekPdfName = (weekKey: string) => `TaskTracker_${weekKey}.pdf`

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const esc = (value: string) => value.replace(/[&<>"']/g, (ch) => ESCAPES[ch] ?? ch)

const TYPE_LABEL: Record<Task['type'], string> = { course: 'Course', assignment: 'Assignment' }
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

const LOGO = `<svg class="logo" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 12.5 8 17l4.5-8.5L15 13l5.5-8.5"/></svg>`

const STYLE = `
@page { size: A4; margin: 16mm 14mm 18mm; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font: 10.5pt/1.45 'Segoe UI', system-ui, sans-serif; color: #151829; }
header { display: flex; align-items: center; justify-content: space-between; padding-bottom: 10pt; border-bottom: 1.5pt solid #4f5bd5; }
.brand { display: flex; align-items: center; gap: 9pt; }
.tile { display: grid; place-items: center; width: 30pt; height: 30pt; border-radius: 8pt; background: #4f5bd5; }
.name { font-size: 15pt; font-weight: 700; letter-spacing: -0.02em; }
.name span { color: #4f5bd5; }
.by { font-size: 8pt; color: #555c7a; }
.meta { display: flex; align-items: center; gap: 8pt; text-align: right; font-size: 9pt; color: #555c7a; }
.meta b { color: #151829; font-weight: 600; }
.avatar { display: inline-grid; place-items: center; width: 26pt; height: 26pt; border-radius: 50%; object-fit: cover; }
.avatar.initial { background: #4f5bd5; color: #ffffff; font-weight: 700; font-size: 12pt; }
h1 { margin: 18pt 0 2pt; font-size: 19pt; letter-spacing: -0.02em; }
.range { margin: 0 0 14pt; color: #555c7a; }
.stats { display: grid; grid-template-columns: repeat(5, 1fr); gap: 7pt; margin-bottom: 18pt; }
.stat { display: flex; flex-direction: column; gap: 2pt; padding: 8pt 10pt; border: 1pt solid #d9dce8; border-radius: 7pt; background: #f3f4f9; }
.stat.count { flex-direction: column-reverse; justify-content: flex-end; }
.stat b { font-size: 14pt; white-space: nowrap; }
.stat b.day { font-size: 12pt; line-height: 17pt; }
.stat span { font-size: 8.5pt; color: #555c7a; }
.stat.co b { color: #0f766e; }
.stat.as b { color: #a84d08; }
section { break-inside: avoid; margin-bottom: 12pt; }
h2 { margin: 0 0 5pt; font-size: 11pt; }
h2 span { font-weight: 400; color: #555c7a; }
table { width: 100%; border-collapse: collapse; }
th { text-align: left; font-size: 8pt; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: #555c7a; padding: 3pt 6pt; border-bottom: 1pt solid #d9dce8; }
td { padding: 5pt 6pt; vertical-align: top; border-bottom: 0.5pt solid #eceef6; }
tr { break-inside: avoid; }
.time { width: 42pt; font-variant-numeric: tabular-nums; color: #555c7a; }
.type { width: 70pt; }
.badge { display: inline-block; padding: 1pt 6pt; border-radius: 99pt; font-size: 8pt; font-weight: 600; }
.badge.course { color: #0f766e; background: rgba(15, 118, 110, 0.1); }
.badge.assignment { color: #a84d08; background: rgba(180, 83, 9, 0.1); }
.notes { color: #555c7a; white-space: pre-wrap; }
.empty { padding: 24pt; text-align: center; color: #555c7a; border: 1pt dashed #d9dce8; border-radius: 7pt; }
`

function stat(value: string, label: string, kind = ''): string {
  return `<div class="stat count${kind ? ` ${kind}` : ''}"><b>${esc(value)}</b> <span>${esc(label)}</span></div>`
}

function row(task: Task): string {
  return `<tr><td class="time">${esc(task.time)}</td><td>${esc(task.taskName)}</td><td class="type"><span class="badge ${task.type}">${TYPE_LABEL[task.type]}</span></td><td>${esc(task.title)}</td><td class="notes">${esc(task.notes)}</td></tr>`
}

function avatarHtml({ name, avatar }: ReportProfile): string {
  if (avatar === null) return `<span class="avatar initial">${esc(initialOf(name))}</span>`
  const src =
    avatar.kind === 'image'
      ? avatar.dataUrl
      : `data:image/svg+xml;base64,${Buffer.from(ANIMAL_SVG[avatar.id]).toString('base64')}`
  return `<img class="avatar" src="${esc(src)}" alt="">`
}

export function weekReportHtml(weekKey: string, tasks: Task[], generatedAt: Date, profile?: ReportProfile): string {
  const { start, end } = weekRange(weekKey)
  const week = getISOWeek(start)
  const range = `${format(start, 'd MMM')} – ${format(end, 'd MMM yyyy')}`

  const counts: Record<string, TypeCounts> = {}
  for (const task of tasks) (counts[task.date] ??= { course: 0, assignment: 0 })[task.type] += 1
  const summary = summariseWeek(weekKey, counts)

  const sorted = [...tasks].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.id - b.id)
  const days = summary.days
    .filter((day) => day.total > 0)
    .map((day) => {
      const dayTasks = sorted.filter((task) => task.date === day.date)
      const heading = `${format(parseIsoDate(day.date), 'EEEE d MMM')} <span>· ${plural(dayTasks.length, 'task')}</span>`
      return `<section><h2>${heading}</h2><table><thead><tr><th>Time</th><th>Task name</th><th>Type</th><th>Title</th><th>Notes</th></tr></thead><tbody>${dayTasks.map(row).join('')}</tbody></table></section>`
    })

  const busiest = summary.busiest ? `${summary.busiest.long} · ${summary.busiest.total}` : '—'

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${REPORT_CSP}">
<title>TaskTracker – Week ${week} report</title>
<style>${STYLE}</style>
</head>
<body>
<header>
  <div class="brand"><div class="tile">${LOGO}</div><div><div class="name">Task<span>Tracker</span></div><div class="by">Powered by Brainwave BPO Inc.</div></div></div>
  <div class="meta">${
    profile
      ? `<div>Prepared by <b>${esc(profile.name)}</b><br>Generated ${esc(format(generatedAt, 'd MMM yyyy, HH:mm'))}</div>${avatarHtml(profile)}`
      : `<div>Generated ${esc(format(generatedAt, 'd MMM yyyy, HH:mm'))}</div>`
  }</div>
</header>
<h1>Week ${week} report</h1>
<p class="range">${esc(range)}</p>
<div class="stats">
  ${stat(String(summary.total), 'Tasks')}
  ${stat(String(summary.course), 'Course', 'co')}
  ${stat(String(summary.assignment), 'Assignment', 'as')}
  <div class="stat"><span>Busiest day</span> <b class="day">${esc(busiest)}</b></div>
  <div class="stat"><span>Daily average</span> <b>${summary.dailyAverage.toFixed(1)}</b></div>
</div>
${days.length ? days.join('\n') : '<p class="empty">No tasks logged this week.</p>'}
</body>
</html>
`
}
