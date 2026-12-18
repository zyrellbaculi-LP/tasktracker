/**
 * This week at a glance (PLAN 7.2): range, total (all 7 days), busiest day, and
 * Mon–Fri bars with today's bar in the accent colour. Bars animate their height.
 */
import { motion } from 'framer-motion'
import { useId } from 'react'
import type { TypeCounts } from '@shared/types'
import { weekStripLabel } from '../../lib/format'
import { summariseWeek } from '@shared/weekSummary'

const BAR_MAX = 56
const tasksLabel = (n: number) => `${n} ${n === 1 ? 'task' : 'tasks'}`

interface Props {
  weekKey: string
  counts: Record<string, TypeCounts>
  today: string
}

export function WeekStrip({ weekKey, counts, today }: Props) {
  const headingId = useId()
  const week = summariseWeek(weekKey, counts)
  const weekdays = week.days.filter((day) => !day.weekend)
  const peak = Math.max(1, ...weekdays.map((day) => day.total))

  return (
    <section
      aria-labelledby={headingId}
      className="neon flex shrink-0 items-end justify-between gap-6 rounded-[18px] border border-bd bg-sf px-6 py-5"
    >
      <h2 id={headingId} className="sr-only">
        This week
      </h2>
      <div className="flex flex-col gap-1">
        <p className="text-[12px] font-semibold tracking-[0.06em] text-mt">{weekStripLabel(weekKey)}</p>
        <p className="font-display text-[30px] leading-tight font-bold">{tasksLabel(week.total)}</p>
        <p className="text-[13px] text-mt">Busiest day: {week.busiest?.long ?? '—'}</p>
      </div>
      <ol className="flex items-end gap-3" aria-label="Tasks per weekday">
        {weekdays.map((day) => {
          const isToday = day.date === today
          return (
            <li
              key={day.date}
              aria-label={`${day.long}: ${tasksLabel(day.total)}`}
              aria-current={isToday ? 'date' : undefined}
              className="flex w-9 flex-col items-center gap-1.5"
            >
              <span className="text-[12px] font-semibold tabular-nums text-tx" aria-hidden>
                {day.total}
              </span>
              <motion.span
                aria-hidden
                className={`block w-full rounded-md ${isToday ? 'bg-ac' : 'bg-sf2'}`}
                initial={false}
                animate={{ height: Math.max(4, (day.total / peak) * BAR_MAX) }}
                transition={{ duration: 0.4 }}
              />
              <span className={`text-[12px] ${isToday ? 'font-semibold text-tx' : 'text-mt'}`} aria-hidden>
                {day.short}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
