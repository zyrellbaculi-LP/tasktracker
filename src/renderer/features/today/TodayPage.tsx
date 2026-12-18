/**
 * Today screen (PLAN 7.2): the "Log a task" form on the left; on the right,
 * today's tasks (oldest first, newest at the bottom) and this week's strip.
 * On launch the panels slide in from ±24px (the right one 100ms later) and the
 * cards stagger 80ms apart (PLAN 9).
 */
import { AnimatePresence, motion, useReducedMotionConfig } from 'framer-motion'
import { useCallback, useRef, useState, type RefObject } from 'react'
import type { Task } from '@shared/types'
import { useToast } from '../../components/Toast'
import { CountChips } from './CountChips'
import { EditTaskDialog } from './EditTaskDialog'
import { TaskCard } from './TaskCard'
import { TaskForm } from './TaskForm'
import { useDeleteTask } from './useDeleteTask'
import { useTodayClock, useTodayData } from './useToday'
import { WeekStrip } from './WeekStrip'

const EASE = [0.2, 0.8, 0.2, 1] as const

/** "2026-W51" → 51 */
const weekNumber = (key: string) => Number(key.slice(-2))

interface Props {
  /** Ctrl+N was pressed: focus Task Name once. */
  focusName?: boolean
  onNameFocused?(): void
  /** Seconds to wait before the launch intro, or null for no intro. */
  introDelay?: number | null
}

const noop = () => undefined

export function TodayPage({ focusName = false, onNameFocused = noop, introDelay = null }: Props) {
  const { today, recheck } = useTodayClock()
  const { loaded, tasks, weekCounts, weekKey, reload } = useTodayData(today)
  const { show } = useToast()
  const reduced = useReducedMotionConfig() ?? false
  const [editing, setEditing] = useState<Task | null>(null)
  // Kept from the first render: later re-renders must not replay the intro.
  const [intro] = useState(introDelay)
  const slideIn = (x: number, delay: number) =>
    intro === null || reduced
      ? { initial: false as const }
      : {
          initial: { opacity: 0, x },
          animate: { opacity: 1, x: 0, transition: { duration: 0.4, ease: EASE, delay: intro + delay } }
        }

  const onSaved = (task: Task) => {
    // Saved just past midnight: the task is on the new day, so move Today there (which reloads).
    if (task.date !== today) recheck()
    else void reload()
    show({ message: `Task saved to Week ${weekNumber(task.weekKey)}` })
  }

  const deleteTask = useDeleteTask(reload)
  const listRef = useRef<HTMLUListElement>(null)
  const [refocusName, setRefocusName] = useState(false)
  const nameFocused = useCallback(() => {
    setRefocusName(false)
    onNameFocused()
  }, [onNameFocused])
  /** Deletes, then moves focus to the card that took its place (or the one above), else Task Name. */
  const onDelete = async (task: Task) => {
    const index = tasks.findIndex((t) => t.id === task.id)
    const remaining = tasks.filter((t) => t.id !== task.id)
    await deleteTask(task)
    const active = document.activeElement
    const lost = !active || active === document.body || active.closest(`[data-task-id="${task.id}"]`) !== null
    if (!lost) return
    const next = remaining[Math.min(index, remaining.length - 1)]
    const button = next && listRef.current?.querySelector<HTMLElement>(`[data-task-id="${next.id}"] button`)
    if (button) button.focus()
    else setRefocusName(true)
  }
  const onDeleteFromDialog = (task: Task) => {
    setEditing(null)
    void onDelete(task)
  }

  const onEdited = () => {
    setEditing(null)
    void reload()
  }

  // Nothing until the first load, so no card or empty state flashes in late.
  if (!loaded) return null

  return (
    <div className="flex h-full min-h-0 gap-6 px-7 py-6">
      <motion.div className="flex shrink-0" {...slideIn(-24, 0)}>
        <TaskForm today={today} onSaved={onSaved} focusName={focusName || refocusName} onNameFocused={nameFocused} />
      </motion.div>

      <motion.div className="flex min-w-0 flex-1 flex-col gap-4" {...slideIn(24, 0.1)}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="glow font-display text-[22px] font-semibold">
              Completed today
            </h2>
            <p className="text-[13px] text-mt">Newest at the bottom · hover a card to delete</p>
          </div>
          <CountChips tasks={tasks} />
        </div>

        {/* Room for the card lift and Synthwave glow, which overflow would clip. */}
        <div className="-mx-5 -my-3 min-h-0 flex-1 overflow-auto px-5 py-4">
          {tasks.length === 0 && (
            <p className="grid h-28 place-items-center rounded-[14px] border border-dashed border-bd px-6 text-center text-[14px] text-mt">
              Nothing logged yet today. Your first task will land here.
            </p>
          )}
          <TaskList
            listRef={listRef}
            tasks={tasks}
            reduced={reduced}
            intro={intro}
            onEdit={setEditing}
            onDelete={(t) => void onDelete(t)}
          />
        </div>

        <WeekStrip weekKey={weekKey} counts={weekCounts} today={today} />
      </motion.div>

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

interface TaskListProps {
  listRef: RefObject<HTMLUListElement>
  tasks: Task[]
  reduced: boolean
  intro: number | null
  onEdit(task: Task): void
  onDelete(task: Task): void
}

/** Mounts once the tasks are loaded, so it knows which cards were there at launch. */
function TaskList({ listRef, tasks, reduced, intro, onEdit, onDelete }: TaskListProps) {
  const playIntro = intro !== null && !reduced
  // Only the cards present at launch stagger in; a card saved later enters at once.
  const [launchIds] = useState(() => new Map(playIntro ? tasks.map((task, i) => [task.id, i]) : []))

  return (
    <ul ref={listRef} aria-label="Completed today" className="flex flex-col gap-2.5">
      <AnimatePresence initial={playIntro}>
        {tasks.map((task) => {
          const launchIndex = launchIds.get(task.id)
          return (
            <motion.li
              key={task.id}
              data-task-id={task.id}
              layout={!reduced}
              initial={reduced ? false : { opacity: 0, x: 24, scale: 0.97 }}
              animate={{
                opacity: 1,
                x: 0,
                scale: 1,
                height: 'auto',
                ...(launchIndex !== undefined && {
                  transition: { duration: 0.3, ease: EASE, delay: (intro ?? 0) + 0.2 + launchIndex * 0.08 }
                })
              }}
              exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, height: 0, transition: { duration: 0.25 } }}
              transition={{ duration: 0.3, ease: EASE }}
            >
              <TaskCard task={task} onEdit={onEdit} onDelete={onDelete} />
            </motion.li>
          )
        })}
      </AnimatePresence>
    </ul>
  )
}
