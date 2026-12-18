/**
 * One task in "Completed today" (PLAN 7.2): a type-coloured side bar, name,
 * title, type badge and time. Click to edit; the delete button shows on hover
 * or keyboard focus.
 */
import { Trash2 } from 'lucide-react'
import type { Task } from '@shared/types'
import { TypeBadge } from '../../components/TypeBadge'

const BAR = { course: 'bg-co', assignment: 'bg-as' } as const

interface Props {
  task: Task
  onEdit(task: Task): void
  onDelete(task: Task): void
}

export function TaskCard({ task, onEdit, onDelete }: Props) {
  return (
    <div className="neon neon-hover group relative flex items-stretch overflow-hidden rounded-[14px] border border-bd bg-sf transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-ac focus-within:border-ac">
      <span className={`my-3 ml-3 w-1 shrink-0 rounded-full ${BAR[task.type]}`} aria-hidden />
      <button
        type="button"
        aria-label={`Edit ${task.taskName}`}
        onClick={() => onEdit(task)}
        className="flex min-w-0 flex-1 items-center gap-4 py-3.5 pr-14 pl-3.5 text-left focus-visible:outline-none"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-[15px] font-semibold text-tx">{task.taskName}</span>
          {task.title && <span className="truncate text-[13px] text-mt">{task.title}</span>}
        </span>
        <TypeBadge type={task.type} />
        <span className="w-11 text-right text-[13px] tabular-nums text-mt">{task.time}</span>
      </button>
      <button
        type="button"
        aria-label={`Delete ${task.taskName}`}
        onClick={() => onDelete(task)}
        className="absolute top-1/2 right-2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-mt opacity-0 transition-opacity duration-200 group-hover:opacity-100 hover:bg-sf2 hover:text-er focus-visible:opacity-100"
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
    </div>
  )
}
