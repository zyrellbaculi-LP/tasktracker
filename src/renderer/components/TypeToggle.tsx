/** Course | Assignment segmented control (PLAN 7.2). */
import type { TaskType } from '@shared/types'
import { TASK_TYPES, TYPE_LABELS } from '../lib/taskType'
import { Segmented, type SegmentOption } from './Segmented'

const DOT: Record<TaskType, string> = { course: 'bg-co', assignment: 'bg-as' }
const OPTIONS: SegmentOption<TaskType>[] = TASK_TYPES.map((type) => ({ value: type, label: TYPE_LABELS[type], dot: DOT[type] }))

interface Props {
  value: TaskType
  onChange(value: TaskType): void
  label?: string
}

export function TypeToggle({ value, onChange, label = 'Type' }: Props) {
  return <Segmented value={value} onChange={onChange} options={OPTIONS} label={label} className="h-11" />
}
