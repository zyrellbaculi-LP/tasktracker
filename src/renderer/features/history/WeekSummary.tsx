/**
 * Weekly summary beside the calendar (PLAN 7.3): total, Course/Assignment split,
 * Mon–Fri bars (the selected day in the accent colour), busiest day, daily
 * average, and the export buttons.
 */
import { motion } from 'framer-motion'
import { Download, LoaderCircle } from 'lucide-react'
import { useId } from 'react'
import type { TypeCounts } from '@shared/types'
import { getISOWeek } from 'date-fns'
import { weekRange } from '@shared/week'
import { weekRangeLabel } from '../../lib/format'
import { summariseWeek } from '@shared/weekSummary'
import { useDataTools } from '../../hooks/useDataTools'
import { tasksLabel } from './filter'

const BAR_MAX = 60

interface Props {
  weekKey: string
  counts: Record<string, TypeCounts>
  /** The selected day, highlighted in the bars; null when a whole week is selected. */
  selectedDate: string | null
}

export function WeekSummary({ weekKey, counts, selectedDate }: Props) {
  const headingId = useId()
  const tools = useDataTools()
  const week = summariseWeek(weekKey, counts)
  const weekdays = week.days.filter((day) => !day.weekend)
  const peak = Math.max(1, ...weekdays.map((day) => day.total))
  const coursePart = week.total === 0 ? 0.5 : week.course / week.total

  return (
    <section
      aria-labelledby={headingId}
      className="neon flex w-[320px] shrink-0 flex-col gap-4 overflow-auto rounded-[18px] border border-bd bg-sf p-6"
    >
      <div>
        <h2 id={headingId} className="glow font-display text-[18px] font-semibold">
          Week {getISOWeek(weekRange(weekKey).start)} summary
        </h2>
        <p className="text-[13px] text-mt">{weekRangeLabel(weekKey)}</p>
      </div>

      <p className="flex items-baseline gap-2">
        <span data-testid="week-total" className="font-display text-[44px] leading-none font-bold">
          {week.total}
        </span>
        <span className="text-[14px] text-mt">{week.total === 1 ? 'task' : 'tasks'}</span>
      </p>

      <div className="flex flex-col gap-2">
        <div className="flex h-2 gap-[3px] overflow-hidden rounded-full" aria-hidden>
          <motion.span
            className={`h-full rounded-full ${week.total === 0 ? 'bg-bd' : 'bg-co'}`}
            initial={false}
            animate={{ flexGrow: coursePart }}
            style={{ flexBasis: 0 }}
          />
          <motion.span
            className={`h-full rounded-full ${week.total === 0 ? 'bg-bd' : 'bg-as'}`}
            initial={false}
            animate={{ flexGrow: 1 - coursePart }}
            style={{ flexBasis: 0 }}
          />
        </div>
        <div className="flex justify-between text-[13px] font-semibold">
          <span className="text-co">{week.course} Course</span>
          <span className="text-as">{week.assignment} Assignment</span>
        </div>
      </div>

      <ol className="flex h-[88px] items-end justify-between gap-2" aria-label="Tasks per weekday">
        {weekdays.map((day) => {
          const selected = day.date === selectedDate
          return (
            <li
              key={day.date}
              aria-label={`${day.long}: ${tasksLabel(day.total)}`}
              aria-current={selected ? 'true' : undefined}
              className="flex flex-1 flex-col items-center gap-1.5"
            >
              <motion.span
                aria-hidden
                className={`block w-full rounded-md ${selected ? 'bg-ac' : 'bg-bd'}`}
                initial={false}
                animate={{ height: Math.max(4, (day.total / peak) * BAR_MAX) }}
                transition={{ duration: 0.4 }}
              />
              <span className={`text-[12px] ${selected ? 'font-semibold text-tx' : 'text-mt'}`} aria-hidden>
                {day.short}
              </span>
            </li>
          )
        })}
      </ol>

      <dl className="flex flex-col gap-2 rounded-xl bg-sf2 px-4 py-3 text-[13px]">
        <div className="flex justify-between">
          <dt className="text-mt">Busiest day</dt>
          <dd data-testid="busiest" className="font-semibold">
            {week.busiest ? `${week.busiest.long} · ${week.busiest.total}` : '—'}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-mt">Daily average</dt>
          <dd data-testid="average" className="font-semibold">
            {week.dailyAverage.toFixed(1)}
          </dd>
        </div>
      </dl>

      <div className="mt-auto flex flex-col gap-2">
        <p className="text-[12px] font-semibold tracking-[0.06em] text-mt">EXPORT THIS WEEK</p>
        <button
          type="button"
          {...tools.buttonProps('exportWeekXlsx')}
          onClick={() => void tools.run('exportWeekXlsx', weekKey)}
          className="gold flex h-11 items-center justify-center gap-2 rounded-xl bg-ac text-[14px] font-semibold text-acx transition-transform duration-200 hover:-translate-y-px active:scale-[0.97] disabled:translate-y-0 disabled:scale-100 disabled:opacity-60"
        >
          {tools.busy === 'exportWeekXlsx' ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
          ) : (
            <Download className="size-4" aria-hidden />
          )}
          Excel (.xlsx)
        </button>
        <button
          type="button"
          {...tools.buttonProps('exportWeekPdf')}
          onClick={() => void tools.run('exportWeekPdf', weekKey)}
          className="flex h-11 items-center justify-center gap-2 rounded-xl border border-bd text-[14px] font-semibold text-tx transition-[transform,background-color] duration-200 hover:-translate-y-px hover:bg-sf2 active:scale-[0.97] disabled:translate-y-0 disabled:scale-100 disabled:opacity-60"
        >
          {tools.busy === 'exportWeekPdf' && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
          PDF report
        </button>
      </div>
    </section>
  )
}
