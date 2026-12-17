import type { TaskType } from '@shared/types'
import { TYPE_LABELS } from '../lib/taskType'

const STYLE: Record<TaskType, string> = {
  course: 'bg-cob text-co',
  assignment: 'bg-asb text-as'
}

/** "Course" / "Assignment" in the type's colours (PLAN 8.2: type colours everywhere). */
export function TypeBadge({ type }: { type: TaskType }) {
  return (
    <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-semibold ${STYLE[type]}`}>
      {TYPE_LABELS[type]}
    </span>
  )
}
