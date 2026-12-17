import type { TaskType } from '@shared/types'

export const TYPE_LABELS: Record<TaskType, string> = { course: 'Course', assignment: 'Assignment' }
export const TASK_TYPES: readonly TaskType[] = ['course', 'assignment']
