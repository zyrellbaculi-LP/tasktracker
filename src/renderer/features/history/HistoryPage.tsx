/**
 * History screen (PLAN 7.3): a month calendar with a type filter, a popover for
 * the clicked day, and the summary of the selected week.
 *
 * Keyboard: arrow keys move between days (roving tabindex, skipping disabled
 * days); PageUp/PageDown change month; T jumps to today.
 */
import { format } from 'date-fns'
import { motion, useReducedMotionConfig } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import type { Task } from '@shared/types'
import { monthGrid, parseIsoDate, toIsoDate, weekKey as weekKeyOf, weekRange } from '@shared/week'
import { Segmented, type SegmentOption } from '../../components/Segmented'
import { useLoaded } from '../../hooks/useLoaded'
import { popoverPlacement, type Placement } from '../../lib/calendar'
import { EditTaskDialog } from '../today/EditTaskDialog'
import { useDeleteTask } from '../today/useDeleteTask'
import { useTodayIso } from '../today/useToday'
import { DayCell } from './DayCell'
import { DayPopover } from './DayPopover'
import type { Filter } from './filter'
import { filteredCount } from './filter'
import { WeekSummary } from './WeekSummary'

const FILTERS: SegmentOption<Filter>[] = [
  { value: 'all', label: 'All' },
  { value: 'course', label: 'Course', text: 'text-co' },
  { value: 'assignment', label: 'Assignment', text: 'text-as' }
]
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const GAP = 6
const POPOVER_GAP = 8

type Selection = { kind: 'day'; date: string } | { kind: 'week'; weekKey: string }
interface Month {
  year: number
  /** 1–12 */
  month: number
}

const monthOf = (iso: string): Month => {
  const d = parseIsoDate(iso)
  return { year: d.getFullYear(), month: d.getMonth() + 1 }
}
const shiftMonth = ({ year, month }: Month, by: number): Month => {
  const d = new Date(year, month - 1 + by, 1)
  return { year: d.getFullYear(), month: d.getMonth() + 1 }
}
/** The same day of the month in another month, clamped (31 Jan → 28 Feb). */
const sameDayIn = ({ year, month }: Month, iso: string): string => {
  const last = new Date(year, month, 0).getDate()
  return toIsoDate(new Date(year, month - 1, Math.min(parseIsoDate(iso).getDate(), last)))
}
const isTextField = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))

export function HistoryPage() {
  const today = useTodayIso()
  const reduced = useReducedMotionConfig() ?? false
  const [view, setView] = useState<Month>(() => monthOf(today))
  const [selection, setSelection] = useState<Selection>({ kind: 'day', date: today })
  const [filter, setFilter] = useState<Filter>('all')
  const [openDate, setOpenDate] = useState<string | null>(null)
  const [editing, setEditing] = useState<Task | null>(null)
  const [focusDate, setFocusDate] = useState(today)
  const [version, setVersion] = useState(0)
  const cells = useRef(new Map<string, HTMLButtonElement>())
  const gridRef = useRef<HTMLDivElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const refocusGrid = useRef(false)

  const rows = monthGrid(view.year, view.month)
  const gridFrom = rows[0]?.days[0]?.date ?? today
  const gridTo = rows.at(-1)?.days[6]?.date ?? today
  const summaryWeek = selection.kind === 'day' ? weekKeyOf(parseIsoDate(selection.date)) : selection.weekKey

  // ---- data (reloaded after an edit via `version`) ----
  const gridCounts = useLoaded(
    useCallback(() => {
      void version
      return window.api.tasks.countsByDate(gridFrom, gridTo)
    }, [gridFrom, gridTo, version])
  )
  const weekCounts = useLoaded(
    useCallback(() => {
      void version
      const { start, end } = weekRange(summaryWeek)
      return window.api.tasks.countsByDate(toIsoDate(start), toIsoDate(end))
    }, [summaryWeek, version])
  )
  const dayTasks = useLoaded(
    useCallback(() => {
      void version
      return openDate
        ? window.api.tasks.byDate(openDate).then((tasks) => ({ date: openDate, tasks }))
        : Promise.resolve(undefined)
    }, [openDate, version])
  )
  // Undefined while the open day is still loading (never the previous day's tasks).
  const popoverTasks =
    dayTasks?.date === openDate ? dayTasks.tasks.filter((task) => filter === 'all' || task.type === filter) : undefined

  // ---- popover open / close ----
  const closePopover = useCallback(
    (returnFocus = true) => {
      if (returnFocus && openDate) cells.current.get(openDate)?.focus()
      setOpenDate(null)
    },
    [openDate]
  )

  const onSelectDay = (date: string) => {
    setSelection({ kind: 'day', date })
    setFocusDate(date)
    setOpenDate((current) => (current === date ? null : date))
  }

  // Esc and clicks outside close the popover, unless the edit dialog is on top.
  useEffect(() => {
    if (!openDate || editing) return
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closePopover()
      }
    }
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node
      if (popoverRef.current?.contains(target)) return
      // The cell's own click toggles the popover.
      if (cells.current.get(openDate)?.contains(target)) return
      closePopover(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onPointer)
    }
  }, [openDate, editing, closePopover])

  // ---- month navigation ----
  const goToMonth = useCallback((next: Month) => {
    setView(next)
    setOpenDate(null)
  }, [])
  const goToday = useCallback(() => {
    goToMonth(monthOf(today))
    setSelection({ kind: 'day', date: today })
    setFocusDate(today)
  }, [goToMonth, today])

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (editing || event.ctrlKey || event.altKey || event.metaKey || isTextField(event.target)) return
      // The grid is rebuilt for the new month: keep keyboard focus on a day if it was on one.
      const fromGrid = gridRef.current?.contains(document.activeElement) ?? false
      if (event.key === 'PageUp' || event.key === 'PageDown') {
        event.preventDefault()
        const next = shiftMonth(view, event.key === 'PageUp' ? -1 : 1)
        goToMonth(next)
        setFocusDate((current) => sameDayIn(next, current))
        refocusGrid.current = fromGrid
      } else if (event.key.toLowerCase() === 't' && !event.shiftKey) {
        event.preventDefault()
        goToday()
        refocusGrid.current = fromGrid
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing, view, goToMonth, goToday])

  // ---- roving focus ----
  const days = rows.flatMap((row) => row.days)
  const isDisabled = (date: string, weekend: boolean) => weekend && filteredCount(gridCounts?.[date], filter) === 0
  const enabledDates = days.filter((d) => !isDisabled(d.date, d.weekend)).map((d) => d.date)
  const tabbableDate = enabledDates.includes(focusDate) ? focusDate : enabledDates[0]

  // After a keyboard month change, focus the new month's tabbable day once it is drawn.
  useEffect(() => {
    const cell = refocusGrid.current && tabbableDate ? cells.current.get(tabbableDate) : undefined
    if (!cell) return
    refocusGrid.current = false
    cell.focus()
  })

  // An edit or delete can remove the pill focus went back to: keep focus in the popover.
  useEffect(() => {
    if (!openDate || editing) return
    const active = document.activeElement
    if (active && active !== document.body) return
    popoverRef.current?.querySelector<HTMLElement>('button[aria-label="Close"]')?.focus()
  }, [popoverTasks, openDate, editing])

  const onCellKey = (event: KeyboardEvent<HTMLButtonElement>, date: string) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key]
    if (step === undefined) return
    event.preventDefault()
    let index = days.findIndex((d) => d.date === date) + step
    while (index >= 0 && index < days.length) {
      const day = days[index]
      if (day && !isDisabled(day.date, day.weekend)) {
        setFocusDate(day.date)
        cells.current.get(day.date)?.focus()
        return
      }
      index += step
    }
  }

  // ---- popover position, next to its cell ----
  const [popoverPos, setPopoverPos] = useState<{ placement: Placement; style: CSSProperties } | null>(null)
  const openRow = rows.findIndex((row) => row.days.some((d) => d.date === openDate))
  const openCol = openRow < 0 ? -1 : (rows[openRow]?.days.findIndex((d) => d.date === openDate) ?? -1)
  useLayoutEffect(() => {
    if (!openDate || openRow < 0) return
    const place = () => {
      const cell = cells.current.get(openDate)
      const grid = gridRef.current
      if (!cell || !grid) return
      // Layout offsets, not client rects: hover lifts and row entrances must not move the popover.
      const c = { left: cell.offsetLeft, top: cell.offsetTop, right: cell.offsetLeft + cell.offsetWidth, bottom: cell.offsetTop + cell.offsetHeight }
      const g = { left: 0, top: 0, right: grid.clientWidth, bottom: grid.clientHeight }
      const placement = popoverPlacement(openCol, openRow, rows.length)
      const style: CSSProperties = {
        ...(placement.side === 'right' ? { left: c.right - g.left + POPOVER_GAP } : { right: g.right - c.left + POPOVER_GAP }),
        ...(placement.anchor === 'top' ? { top: c.top - g.top } : { bottom: g.bottom - c.bottom })
      }
      setPopoverPos({ placement, style })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [openDate, openRow, openCol, rows.length])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const deleteTask = useDeleteTask(reload)
  const onEdited = () => {
    setEditing(null)
    reload()
  }
  const onDeleteFromDialog = (task: Task) => {
    setEditing(null)
    void deleteTask(task)
  }

  if (!gridCounts) return null

  const monthTitle = format(new Date(view.year, view.month - 1, 1), 'MMMM yyyy')
  const placement = popoverPos?.placement ?? popoverPlacement(Math.max(0, openCol), Math.max(0, openRow), rows.length)

  return (
    <div className="flex h-full min-h-0 gap-6 px-7 py-6">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => goToMonth(shiftMonth(view, -1))}
              className="grid size-10 place-items-center rounded-xl border border-bd bg-sf text-tx transition-transform hover:-translate-y-px active:scale-[0.97]"
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <h2 aria-live="polite" className="glow w-[220px] text-center font-display text-[24px] font-semibold">
              {monthTitle}
            </h2>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => goToMonth(shiftMonth(view, 1))}
              className="grid size-10 place-items-center rounded-xl border border-bd bg-sf text-tx transition-transform hover:-translate-y-px active:scale-[0.97]"
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={goToday}
              className="h-10 rounded-xl border border-bd bg-sf px-4 text-[14px] font-medium text-tx transition-transform hover:-translate-y-px active:scale-[0.97]"
            >
              Today
            </button>
          </div>
          <Segmented<Filter> value={filter} onChange={setFilter} options={FILTERS} label="Filter by type" className="h-11" />
        </div>

        <div
          className="grid gap-[6px] text-[12px] font-semibold tracking-[0.06em] text-mt uppercase"
          style={{ gridTemplateColumns: `54px repeat(7, minmax(0, 1fr))` }}
          aria-hidden
        >
          <span className="text-center">Wk</span>
          {WEEKDAYS.map((d) => (
            <span key={d} className="pl-1">
              {d}
            </span>
          ))}
        </div>

        <div
          ref={gridRef}
          key={`${view.year}-${view.month}`}
          role="group"
          aria-label={monthTitle}
          className="relative grid min-h-0 flex-1"
          style={{ gap: GAP, gridTemplateRows: `repeat(${rows.length}, minmax(64px, 1fr))` }}
        >
          {rows.map((row, r) => {
            const weekSelected = row.weekKey === summaryWeek
            return (
              <motion.div
                key={row.weekKey}
                className="grid min-h-0"
                style={{ gap: GAP, gridTemplateColumns: `54px repeat(7, minmax(0, 1fr))` }}
                initial={reduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: reduced ? 0 : r * 0.06 }}
              >
                <button
                  type="button"
                  aria-label={`Week ${row.week}`}
                  aria-pressed={weekSelected}
                  onClick={() => {
                    setSelection({ kind: 'week', weekKey: row.weekKey })
                    setOpenDate(null)
                  }}
                  className={[
                    'grid place-items-center rounded-xl border text-[13px] font-semibold transition-colors',
                    weekSelected ? 'border-ac/60 bg-ac/15 text-ac' : 'border-bd bg-sf text-mt hover:text-tx'
                  ].join(' ')}
                >
                  W{row.week}
                </button>
                {row.days.map((day) => (
                  <DayCell
                    key={day.date}
                    ref={(el) => {
                      if (el) cells.current.set(day.date, el)
                      else cells.current.delete(day.date)
                    }}
                    day={day}
                    counts={gridCounts[day.date]}
                    filter={filter}
                    isToday={day.date === today}
                    selected={selection.kind === 'day' && selection.date === day.date}
                    tabbable={day.date === tabbableDate}
                    onSelect={onSelectDay}
                    onKeyDown={onCellKey}
                  />
                ))}
              </motion.div>
            )
          })}

          {openDate && openRow >= 0 && (
            <DayPopover
              key={openDate}
              ref={popoverRef}
              date={openDate}
              tasks={popoverTasks}
              placement={placement}
              style={popoverPos?.style ?? {}}
              onClose={() => closePopover()}
              onEdit={setEditing}
            />
          )}
        </div>
      </div>

      {weekCounts && (
        <WeekSummary
          weekKey={summaryWeek}
          counts={weekCounts}
          selectedDate={selection.kind === 'day' ? selection.date : null}
        />
      )}

      {editing && (
        <EditTaskDialog
          task={editing}
          maxDate={today}
          onSaved={onEdited}
          onDelete={onDeleteFromDialog}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
