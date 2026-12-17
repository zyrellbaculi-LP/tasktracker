/** "N tasks · N Course · N Assignment" chips beside "Completed today" (PLAN 7.2). */
import type { Task } from '@shared/types'
import { AnimatedNumber } from '../../components/AnimatedNumber'

const CHIP = 'inline-flex h-8 items-center gap-1 rounded-full px-3 text-[12px] font-semibold'

export function CountChips({ tasks }: { tasks: Task[] }) {
  const course = tasks.filter((task) => task.type === 'course').length
  return (
    <div role="group" aria-label="Today’s counts" className="flex gap-2">
      <span className={`${CHIP} border border-bd bg-sf2 text-tx`}>
        <span className="tabular-nums"><AnimatedNumber value={tasks.length} /></span>
        <span>{tasks.length === 1 ? 'task' : 'tasks'}</span>
      </span>
      <span className={`${CHIP} bg-cob text-co`}>
        <span className="tabular-nums"><AnimatedNumber value={course} /></span>
        <span>Course</span>
      </span>
      <span className={`${CHIP} bg-asb text-as`}>
        <span className="tabular-nums"><AnimatedNumber value={tasks.length - course} /></span>
        <span>Assignment</span>
      </span>
    </div>
  )
}
