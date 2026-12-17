/**
 * One calendar day (PLAN 7.3): day number (today in an accent circle), "N tasks",
 * and a row of type-coloured dots that ends in "+N" when they don't fit.
 * Empty weekends are disabled.
 */
import { format } from 'date-fns'
import { forwardRef, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { TypeCounts } from '@shared/types'
import type { GridDay } from '@shared/week'
import { parseIsoDate } from '@shared/week'
import { fitDots } from '../../lib/calendar'
import { filteredCount, tasksLabel, type Filter } from './filter'

interface Props {
  day: GridDay
  counts: TypeCounts | undefined
  filter: Filter
  isToday: boolean
  selected: boolean
  tabbable: boolean
  onSelect(date: string): void
  onKeyDown(event: KeyboardEvent<HTMLButtonElement>, date: string): void
}

/** Width of the dot row, kept current with a ResizeObserver (0 where there is none, e.g. tests). */
function useWidth() {
  const ref = useRef<HTMLSpanElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

export const DayCell = forwardRef<HTMLButtonElement, Props>(function DayCell(
  { day, counts, filter, isToday, selected, tabbable, onSelect, onKeyDown },
  ref
) {
  const [dotsRef, width] = useWidth()
  const count = filteredCount(counts, filter)
  const course = filter === 'assignment' ? 0 : (counts?.course ?? 0)
  const { dots, more } = fitDots(count, width)
  const date = parseIsoDate(day.date)
  const disabled = day.weekend && count === 0

  return (
    <button
      ref={ref}
      type="button"
      data-date={day.date}
      aria-label={`${format(date, 'EEEE d MMMM')}, ${tasksLabel(count)}`}
      aria-current={isToday ? 'date' : undefined}
      aria-pressed={selected}
      disabled={disabled}
      tabIndex={tabbable ? 0 : -1}
      onClick={() => onSelect(day.date)}
      onKeyDown={(event) => onKeyDown(event, day.date)}
      className={[
        'flex min-h-16 min-w-0 flex-col justify-between rounded-xl border p-2.5 text-left transition-[transform,border-color,box-shadow] duration-200',
        day.weekend ? 'bg-transparent' : 'bg-sf',
        selected ? 'border-ac shadow-[0_0_0_3px_var(--ring)]' : 'border-bd',
        disabled ? 'cursor-default' : 'hover:-translate-y-0.5 hover:border-ac'
      ].join(' ')}
    >
      <span className="flex items-start justify-between gap-1">
        <span
          className={[
            'grid size-7 place-items-center rounded-full text-[14px] font-semibold',
            isToday ? 'bg-ac text-acx' : day.inMonth ? 'text-tx' : 'text-mt'
          ].join(' ')}
        >
          {date.getDate()}
        </span>
        {count > 0 && <span className="pt-1 text-[12px] whitespace-nowrap text-mt">{tasksLabel(count)}</span>}
      </span>
      <span ref={dotsRef} className="flex h-3 items-center gap-1 overflow-hidden" aria-hidden>
        {Array.from({ length: dots }, (_, i) => (
          <span key={i} data-dot className={`h-1.5 w-3 shrink-0 rounded-[3px] ${i < course ? 'bg-co' : 'bg-as'}`} />
        ))}
        {more > 0 && <span className="text-[11px] leading-none font-semibold text-mt">+{more}</span>}
      </span>
    </button>
  )
})
