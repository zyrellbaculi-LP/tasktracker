import type { TaskType, TypeCounts } from '@shared/types'

export type Filter = 'all' | TaskType

/** The count a calendar cell shows under the type filter. */
export function filteredCount(counts: TypeCounts | undefined, filter: Filter): number {
  if (!counts) return 0
  return filter === 'all' ? counts.course + counts.assignment : counts[filter]
}

export const tasksLabel = (n: number) => `${n} ${n === 1 ? 'task' : 'tasks'}`
