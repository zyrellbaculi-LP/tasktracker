/**
 * Task queries (PLAN sections 5, 6 and 10). Every saved task counts as completed;
 * delete is a soft delete so Undo can restore it, and old soft-deletes are purged.
 */
import type Database from 'better-sqlite3'
import { format, subDays } from 'date-fns'
import type { NewTaskInput, Task, TaskPatch, TaskType, TypeCounts } from '@shared/types'
import { parseIsoDate, toIsoDate, weekKey } from '@shared/week'

export interface TaskRepo {
  create(input: NewTaskInput): Task
  update(id: number, patch: TaskPatch): Task
  /** Soft delete. */
  remove(id: number): void
  /** Undo a soft delete. */
  restore(id: number): Task
  /** One day's tasks, ordered by time, then id. */
  byDate(date: string): Task[]
  /** Tasks from `from` to `to` inclusive, ordered by date, time, id. */
  byRange(from: string, to: string): Task[]
  /** Per-day counts by type; days with no tasks are left out. */
  countsByDate(from: string, to: string): Record<string, TypeCounts>
  /** Distinct previous titles starting with `prefix`: same type first, then most recent. Max 8. */
  titleSuggestions(prefix: string, type?: TaskType): string[]
  /** Permanently removes tasks soft-deleted more than 30 days ago. Returns how many. */
  purgeDeleted(): number
}

interface TaskRow {
  id: number
  task_name: string
  type: TaskType
  title: string
  notes: string
  date: string
  time: string
  week_key: string
  created_at: string
  updated_at: string
}

const COLUMNS = 'id, task_name, type, title, notes, date, time, week_key, created_at, updated_at'
const SUGGESTION_LIMIT = 8
const PURGE_AFTER_DAYS = 30

const toTask = (row: TaskRow): Task => ({
  id: row.id,
  taskName: row.task_name,
  type: row.type,
  title: row.title,
  notes: row.notes,
  date: row.date,
  time: row.time,
  weekKey: row.week_key,
  createdAt: row.created_at,
  updatedAt: row.updated_at
})

const requireTaskName = (name: string): string => {
  const trimmed = name.trim()
  if (trimmed.length === 0) throw new Error('Task name is required')
  return trimmed
}

/** Escapes LIKE wildcards so the user's text matches literally (used with ESCAPE '\'). */
const escapeLike = (text: string): string => text.replace(/[\\%_]/g, (c) => `\\${c}`)

export function createTaskRepo(db: Database.Database, now: () => Date = () => new Date()): TaskRepo {
  const statements = {
    insert: db.prepare<[string, TaskType, string, string, string, string, string, string, string], TaskRow>(
      `INSERT INTO tasks (task_name, type, title, notes, date, time, week_key, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING ${COLUMNS}`
    ),
    live: db.prepare<[number], TaskRow>(`SELECT ${COLUMNS} FROM tasks WHERE id = ? AND deleted_at IS NULL`),
    update: db.prepare<[string, TaskType, string, string, string, string, string, number], TaskRow>(
      `UPDATE tasks SET task_name = ?, type = ?, title = ?, notes = ?, date = ?, week_key = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL RETURNING ${COLUMNS}`
    ),
    remove: db.prepare<[string, number]>(`UPDATE tasks SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL`),
    restore: db.prepare<[number], TaskRow>(
      `UPDATE tasks SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL RETURNING ${COLUMNS}`
    ),
    byDate: db.prepare<[string], TaskRow>(
      `SELECT ${COLUMNS} FROM tasks WHERE date = ? AND deleted_at IS NULL ORDER BY time, id`
    ),
    byRange: db.prepare<[string, string], TaskRow>(
      `SELECT ${COLUMNS} FROM tasks WHERE date BETWEEN ? AND ? AND deleted_at IS NULL ORDER BY date, time, id`
    ),
    counts: db.prepare<[string, string], { date: string; course: number; assignment: number }>(
      `SELECT date,
              sum(type = 'course')     AS course,
              sum(type = 'assignment') AS assignment
       FROM tasks WHERE date BETWEEN ? AND ? AND deleted_at IS NULL
       GROUP BY date ORDER BY date`
    ),
    suggestions: db.prepare<[{ type: TaskType | null; prefix: string; limit: number }], { title: string }>(
      `SELECT title
       FROM tasks
       WHERE deleted_at IS NULL AND title <> '' AND title LIKE @prefix || '%' ESCAPE '\\'
       GROUP BY title
       ORDER BY max(type = @type) DESC, max(created_at) DESC, max(id) DESC
       LIMIT @limit`
    ),
    purge: db.prepare<[string]>(`DELETE FROM tasks WHERE deleted_at IS NOT NULL AND deleted_at < ?`)
  }

  const notFound = (id: number) => new Error(`Task ${id} not found`)

  return {
    create(input) {
      const at = now()
      const stamp = at.toISOString()
      const row = statements.insert.get(
        requireTaskName(input.taskName),
        input.type,
        input.title.trim(),
        input.notes.trim(),
        toIsoDate(at),
        format(at, 'HH:mm'),
        weekKey(at),
        stamp,
        stamp
      )
      if (!row) throw new Error('Saving the task returned no row')
      return toTask(row)
    },

    update(id, patch) {
      const current = statements.live.get(id)
      if (!current) throw notFound(id)
      const date = patch.date ?? current.date
      const row = statements.update.get(
        patch.taskName === undefined ? current.task_name : requireTaskName(patch.taskName),
        patch.type ?? current.type,
        patch.title === undefined ? current.title : patch.title.trim(),
        patch.notes === undefined ? current.notes : patch.notes.trim(),
        date,
        weekKey(parseIsoDate(date)),
        now().toISOString(),
        id
      )
      if (!row) throw notFound(id)
      return toTask(row)
    },

    remove(id) {
      const result = statements.remove.run(now().toISOString(), id)
      if (result.changes === 0) throw notFound(id)
    },

    restore(id) {
      const row = statements.restore.get(id)
      if (!row) throw notFound(id)
      return toTask(row)
    },

    byDate: (date) => statements.byDate.all(date).map(toTask),

    byRange: (from, to) => statements.byRange.all(from, to).map(toTask),

    countsByDate(from, to) {
      const counts: Record<string, TypeCounts> = {}
      for (const row of statements.counts.all(from, to)) {
        counts[row.date] = { course: row.course, assignment: row.assignment }
      }
      return counts
    },

    titleSuggestions: (prefix, type) =>
      statements.suggestions.all({ type: type ?? null, prefix: escapeLike(prefix), limit: SUGGESTION_LIMIT }).map((r) => r.title),

    purgeDeleted() {
      const cutoff = subDays(now(), PURGE_AFTER_DAYS).toISOString()
      return statements.purge.run(cutoff).changes
    }
  }
}
