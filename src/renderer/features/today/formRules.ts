/** Shared by the Today form and the edit dialog (PLAN 7.2, 9, 10). */
import type { TaskType } from '@shared/types'

export const LAST_TYPE_KEY = 'tasktracker.lastType'
export const SAVED_MS = 1800
/** Validation shake: x [0,-6,6,-6,6,0] over 450ms (PLAN 9). */
export const SHAKE = { x: [0, -6, 6, -6, 6, 0] }
export const SHAKE_MS = 450
export const NAME_REQUIRED = 'Task name is required'
export const FUTURE_DATE = 'The date can’t be in the future'

export const TITLE_PLACEHOLDER: Record<TaskType, string> = {
  course: 'Course name, e.g. Data Protection Essentials',
  assignment: 'Asset name, e.g. Q1 Onboarding one-pager'
}

/** What the "Log a task" form holds before it is saved. */
export interface TaskDraft {
  taskName: string
  type: TaskType
  title: string
  notes: string
}

/** The type starts as the last one used on this computer. */
export function readLastType(): TaskType {
  return localStorage.getItem(LAST_TYPE_KEY) === 'assignment' ? 'assignment' : 'course'
}

export const blankDraft = (): TaskDraft => ({ taskName: '', type: readLastType(), title: '', notes: '' })
