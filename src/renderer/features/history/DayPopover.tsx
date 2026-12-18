/**
 * The tasks of one day, next to its calendar cell (PLAN 7.3). Pills stagger in;
 * hovering or focusing one shows its Title and Notes; clicking one edits it.
 * Focus moves in on open and Tab stays inside. Esc, clicking outside, × and
 * clicking the same cell close it (handled by the page).
 */
import { format, getISOWeek } from 'date-fns'
import { motion, useReducedMotionConfig } from 'framer-motion'
import { X } from 'lucide-react'
import { forwardRef, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import type { Task } from '@shared/types'
import { parseIsoDate } from '@shared/week'
import type { Placement } from '../../lib/calendar'
import { tasksLabel } from './filter'

const PILL = {
  course: 'border-co/50 bg-cob text-tx',
  assignment: 'border-as/50 bg-asb text-tx'
} as const
const DOT = { course: 'bg-co', assignment: 'bg-as' } as const

interface Props {
  date: string
  /** Undefined while loading. */
  tasks: Task[] | undefined
  placement: Placement
  /** Position inside the calendar, from the cell's box. */
  style: CSSProperties
  onClose(): void
  onEdit(task: Task): void
}

const FOCUSABLE = 'button:not([disabled]), [href], input, [tabindex]:not([tabindex="-1"])'

const focusVisible = (el: HTMLElement) => {
  try {
    return el.matches(':focus-visible')
  } catch {
    return true
  }
}

export const DayPopover = forwardRef<HTMLDivElement, Props>(function DayPopover(
  { date, tasks, placement, style, onClose, onEdit },
  ref
) {
  const ids = useId()
  const reduced = useReducedMotionConfig() ?? false
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [focused, setFocused] = useState<number | null>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  const [tipTop, setTipTop] = useState(0)
  const day = parseIsoDate(date)
  const tipFor = hovered ?? focused
  const tipTask = tasks?.find((task) => task.id === tipFor)

  // Focus the first pill (or ×) once the day's tasks are in.
  const ready = tasks !== undefined
  useEffect(() => {
    if (!ready) return
    const root = rootRef.current
    const target = root?.querySelector<HTMLElement>('[data-pill]') ?? root?.querySelector<HTMLElement>('button')
    target?.focus()
  }, [ready, date])

  const showTip = (id: number, pill: HTMLElement) => {
    const root = rootRef.current
    if (root) setTipTop(pill.getBoundingClientRect().bottom - root.getBoundingClientRect().top + 6)
    return id
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Tab') return
    const items = [...(rootRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])]
    const first = items[0]
    const last = items.at(-1)
    if (!first || !last) return
    if (event.shiftKey && (document.activeElement === first || !rootRef.current?.contains(document.activeElement))) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <motion.div
      ref={(el) => {
        rootRef.current = el
        if (typeof ref === 'function') ref(el)
        else if (ref) ref.current = el
      }}
      role="dialog"
      aria-labelledby={`${ids}-title`}
      data-side={placement.side}
      data-anchor={placement.anchor}
      onKeyDown={onKeyDown}
      initial={reduced ? false : { opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
      style={{
        ...style,
        transformOrigin: `${placement.side === 'right' ? 'left' : 'right'} ${placement.anchor}`
      }}
      className="neon absolute z-30 flex w-[360px] flex-col gap-3 rounded-2xl border border-ac bg-sf p-5 shadow-[var(--shadow-popover)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 id={`${ids}-title`} className="glow font-display text-[18px] font-semibold">
            {format(day, 'EEEE d MMM')}
          </h3>
          <p className="text-[12px] text-mt">
            {tasks ? `${tasksLabel(tasks.length)} · ` : ''}Week {getISOWeek(day)}
          </p>
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="grid size-10 place-items-center rounded-lg border border-bd text-mt hover:bg-sf2 hover:text-tx"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      {tasks?.length === 0 && <p className="text-[13px] text-mt">No tasks logged this day.</p>}

      {tasks && tasks.length > 0 && (
        <>
          <ul className="flex max-h-[280px] flex-wrap content-start gap-2 overflow-y-auto">
            {tasks.map((task, index) => (
              <motion.li
                key={task.id}
                initial={reduced ? false : { opacity: 0, y: 8, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.25, delay: reduced ? 0 : index * 0.05 }}
              >
                <button
                  type="button"
                  data-pill
                  aria-describedby={`${ids}-desc-${task.id}`}
                  onClick={() => onEdit(task)}
                  onFocus={(event) => {
                    // Keyboard focus only: the focus placed here when a click opens the popover shows no tooltip.
                    if (focusVisible(event.currentTarget)) setFocused(showTip(task.id, event.currentTarget))
                  }}
                  onBlur={() => setFocused(null)}
                  onMouseEnter={(event) => setHovered(showTip(task.id, event.currentTarget))}
                  onMouseLeave={() => setHovered(null)}
                  className={`inline-flex h-9 items-center gap-2 rounded-full border px-3 text-[13px] font-medium transition-transform hover:-translate-y-px ${PILL[task.type]}`}
                >
                  <span className={`size-2 rounded-full ${DOT[task.type]}`} aria-hidden />
                  {task.taskName} · {task.time}
                </button>
                <span id={`${ids}-desc-${task.id}`} className="sr-only">
                  {task.title || 'No title'}
                  {task.notes ? `. ${task.notes}` : ''}
                </span>
              </motion.li>
            ))}
          </ul>
          <p className="text-[12px] text-mt">Hover a pill to see its title · click to edit</p>
        </>
      )}

      {/* No exit animation: an outgoing tooltip must not linger beside the new one. */}
      {tipTask && (
          <motion.div
            key={tipTask.id}
            role="tooltip"
            initial={reduced ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            style={{ top: tipTop }}
            className="pointer-events-none absolute inset-x-5 z-10 rounded-xl bg-tx px-3 py-2 text-[13px] text-bg shadow-[var(--shadow-toast)]"
          >
            <p className="font-semibold">{tipTask.title || 'No title'}</p>
            {tipTask.notes && <p className="mt-0.5 whitespace-pre-wrap opacity-80">{tipTask.notes}</p>}
          </motion.div>
      )}
    </motion.div>
  )
})
