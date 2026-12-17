/**
 * Today screen (PLAN 7.2): the "Log a task" form on the left; on the right,
 * today's tasks (oldest first, newest at the bottom) and this week's strip.
 */
import { AnimatePresence, motion, useReducedMotionConfig } from 'framer-motion'
import { useState } from 'react'
import type { Task } from '@shared/types'
import { useToast } from '../../components/Toast'
import { CountChips } from './CountChips'
import { EditTaskDialog } from './EditTaskDialog'
import { TaskCard } from './TaskCard'
import { TaskForm } from './TaskForm'
import { useTodayData, useTodayIso } from './useToday'
import { WeekStrip } from './WeekStrip'

const EASE = [0.2, 0.8, 0.2, 1] as const

/** "2026-W51" → 51 */
const weekNumber = (key: string) => Number(key.slice(-2))

interface Props {
  /** Ctrl+N was pressed: focus Task Name once. */
  focusName?: boolean
  onNameFocused?(): void
}

const noop = () => undefined

export function TodayPage({ focusName = false, onNameFocused = noop }: Props) {
  const today = useTodayIso()
  const { loaded, tasks, weekCounts, weekKey, reload } = useTodayData(today)
  const { show } = useToast()
  const reduced = useReducedMotionConfig() ?? false
  const [editing, setEditing] = useState<Task | null>(null)

  const onSaved = (task: Task) => {
    void reload()
    show({ message: `Task saved to Week ${weekNumber(task.weekKey)}` })
  }

  const onDelete = async (task: Task) => {
    await window.api.tasks.remove(task.id)
    await reload()
    show({
      message: 'Task deleted',
      action: {
        label: 'Undo',
        onClick: () => {
          void window.api.tasks
            .restore(task.id)
            .then(reload)
            .then(() => show({ message: 'Task restored' }))
        }
      }
    })
  }

  const onEdited = () => {
    setEditing(null)
    void reload()
  }

  // Nothing until the first load, so no card or empty state flashes in late.
  if (!loaded) return null

  return (
    <div className="flex h-full min-h-0 gap-6 px-7 py-6">
      <TaskForm today={today} onSaved={onSaved} focusName={focusName} onNameFocused={onNameFocused} />

      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-[22px] font-semibold">
              Completed today
            </h2>
            <p className="text-[13px] text-mt">Newest at the bottom · hover a card to delete</p>
          </div>
          <CountChips tasks={tasks} />
        </div>

        <div className="-mx-1 min-h-0 flex-1 overflow-auto px-1 pt-1 pb-1">
          {tasks.length === 0 && (
            <p className="grid h-28 place-items-center rounded-[14px] border border-dashed border-bd px-6 text-center text-[14px] text-mt">
              Nothing logged yet today. Your first task will land here.
            </p>
          )}
          <ul aria-label="Completed today" className="flex flex-col gap-2.5">
            <AnimatePresence initial={false}>
              {tasks.map((task) => (
                <motion.li
                  key={task.id}
                  layout={!reduced}
                  initial={reduced ? false : { opacity: 0, x: 24, scale: 0.97 }}
                  animate={{ opacity: 1, x: 0, scale: 1, height: 'auto' }}
                  exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, height: 0, transition: { duration: 0.25 } }}
                  transition={{ duration: 0.3, ease: EASE }}
                >
                  <TaskCard task={task} onEdit={setEditing} onDelete={(t) => void onDelete(t)} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>

        <WeekStrip weekKey={weekKey} counts={weekCounts} today={today} />
      </div>

      {editing && (
        <EditTaskDialog task={editing} maxDate={today} onSaved={onEdited} onClose={() => setEditing(null)} />
      )}
    </div>
  )
}
