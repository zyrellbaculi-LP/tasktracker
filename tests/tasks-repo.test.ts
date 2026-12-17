import type Database from 'better-sqlite3'
import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../src/main/db'
import { createTaskRepo, type TaskRepo } from '../src/main/repo/tasks'
import type { NewTaskInput } from '@shared/types'

let db: Database.Database
let clock: Date
let repo: TaskRepo

/** Set the clock to a local date/time (month is 1-based). */
const at = (y: number, m: number, d: number, h = 9, min = 0) => {
  clock = new Date(y, m - 1, d, h, min)
}

const input = (over: Partial<NewTaskInput> = {}): NewTaskInput => ({
  taskName: 'Storyboard revisions',
  type: 'course',
  title: 'Fire Safety Awareness – Module 3',
  notes: '',
  ...over
})

beforeEach(() => {
  db = openDatabase(':memory:')
  at(2026, 12, 17, 9, 42)
  repo = createTaskRepo(db, () => clock)
})

describe('create', () => {
  it('stamps local date, time and ISO week from the clock', () => {
    const task = repo.create(input())
    expect(task).toMatchObject({
      taskName: 'Storyboard revisions',
      type: 'course',
      title: 'Fire Safety Awareness – Module 3',
      notes: '',
      date: '2026-12-17',
      time: '09:42',
      weekKey: '2026-W51'
    })
    expect(task.id).toBeGreaterThan(0)
    expect(task.createdAt).toBe(clock.toISOString())
    expect(task.updatedAt).toBe(task.createdAt)
  })

  it('trims surrounding whitespace from text fields', () => {
    const task = repo.create(input({ taskName: '  Export SCORM  ', title: ' Data Protection ', notes: ' n ' }))
    expect([task.taskName, task.title, task.notes]).toEqual(['Export SCORM', 'Data Protection', 'n'])
  })

  it('rejects a blank task name', () => {
    expect(() => repo.create(input({ taskName: '   ' }))).toThrow(/task name/i)
  })

  it('uses the ISO week-year at the year boundary', () => {
    at(2027, 1, 1)
    expect(repo.create(input()).weekKey).toBe('2026-W53')
  })
})

describe('byDate', () => {
  it('returns that day only, ordered by time and then by id', () => {
    at(2026, 12, 17, 13, 25)
    const late = repo.create(input({ taskName: 'Late' }))
    at(2026, 12, 17, 9, 42)
    const early1 = repo.create(input({ taskName: 'Early 1' }))
    const early2 = repo.create(input({ taskName: 'Early 2' }))
    at(2026, 12, 18, 8, 0)
    repo.create(input({ taskName: 'Tomorrow' }))

    expect(repo.byDate('2026-12-17').map((t) => t.id)).toEqual([early1.id, early2.id, late.id])
  })
})

describe('update', () => {
  it('changes the given fields, keeps the others and bumps updatedAt', () => {
    const task = repo.create(input())
    at(2026, 12, 17, 10, 0)
    const updated = repo.update(task.id, { taskName: 'Storyboard v2', type: 'assignment' })
    expect(updated).toMatchObject({
      id: task.id,
      taskName: 'Storyboard v2',
      type: 'assignment',
      title: task.title,
      date: task.date,
      time: task.time,
      createdAt: task.createdAt
    })
    expect(updated.updatedAt).toBe(clock.toISOString())
  })

  it('moving a task to another day recomputes its week', () => {
    const task = repo.create(input())
    const moved = repo.update(task.id, { date: '2026-12-28' })
    expect(moved).toMatchObject({ date: '2026-12-28', weekKey: '2026-W53' })
    expect(repo.byDate('2026-12-17')).toEqual([])
    expect(repo.byDate('2026-12-28').map((t) => t.id)).toEqual([task.id])
  })

  it('throws for a missing or deleted task', () => {
    expect(() => repo.update(999, { taskName: 'x' })).toThrow(/not found/i)
    const task = repo.create(input())
    repo.remove(task.id)
    expect(() => repo.update(task.id, { taskName: 'x' })).toThrow(/not found/i)
  })
})

describe('remove and restore', () => {
  it('soft-deletes a task so it disappears from lists', () => {
    const task = repo.create(input())
    repo.remove(task.id)
    expect(repo.byDate('2026-12-17')).toEqual([])
    expect(db.prepare('SELECT count(*) FROM tasks').pluck().get()).toBe(1)
  })

  it('restore brings the task back in its original position', () => {
    at(2026, 12, 17, 9, 0)
    const a = repo.create(input({ taskName: 'A' }))
    at(2026, 12, 17, 10, 0)
    const b = repo.create(input({ taskName: 'B' }))
    at(2026, 12, 17, 11, 0)
    const c = repo.create(input({ taskName: 'C' }))

    repo.remove(b.id)
    const restored = repo.restore(b.id)

    expect(restored).toEqual(b)
    expect(repo.byDate('2026-12-17').map((t) => t.id)).toEqual([a.id, b.id, c.id])
  })

  it('throws when removing or restoring a task that does not exist', () => {
    expect(() => repo.remove(999)).toThrow(/not found/i)
    expect(() => repo.restore(999)).toThrow(/not found/i)
  })
})

describe('byRange', () => {
  it('returns tasks between two dates inclusive, in date then time order', () => {
    at(2026, 12, 13)
    repo.create(input({ taskName: 'Before' }))
    at(2026, 12, 15, 14, 0)
    const tue = repo.create(input({ taskName: 'Tue' }))
    at(2026, 12, 14, 16, 0)
    const mon = repo.create(input({ taskName: 'Mon' }))
    at(2026, 12, 20, 9, 0)
    const sun = repo.create(input({ taskName: 'Sun' }))
    at(2026, 12, 21)
    repo.create(input({ taskName: 'After' }))

    expect(repo.byRange('2026-12-14', '2026-12-20').map((t) => t.id)).toEqual([mon.id, tue.id, sun.id])
  })
})

describe('countsByDate', () => {
  it('counts course and assignment tasks per day, skipping deleted ones', () => {
    at(2026, 12, 14)
    repo.create(input({ type: 'course' }))
    repo.create(input({ type: 'course' }))
    repo.create(input({ type: 'assignment' }))
    at(2026, 12, 15)
    const gone = repo.create(input({ type: 'course' }))
    repo.create(input({ type: 'assignment' }))
    repo.remove(gone.id)
    at(2026, 12, 22)
    repo.create(input())

    expect(repo.countsByDate('2026-12-14', '2026-12-20')).toEqual({
      '2026-12-14': { course: 2, assignment: 1 },
      '2026-12-15': { course: 0, assignment: 1 }
    })
  })
})

describe('titleSuggestions', () => {
  const seed = (title: string, type: NewTaskInput['type'], minute: number) => {
    at(2026, 12, 17, 9, minute)
    repo.create(input({ title, type }))
  }

  it('matches the prefix case-insensitively and returns each title once', () => {
    seed('Data Protection Essentials', 'course', 1)
    seed('Data Protection Essentials', 'course', 2)
    seed('Fire Safety', 'course', 3)
    expect(repo.titleSuggestions('data')).toEqual(['Data Protection Essentials'])
  })

  it('lists the same type first, then the most recent first', () => {
    seed('Q1 One-pager', 'assignment', 1)
    seed('Q1 Onboarding course', 'course', 2)
    seed('Q1 Poster', 'assignment', 3)
    seed('Q1 Leadership', 'course', 4)
    expect(repo.titleSuggestions('Q1', 'course')).toEqual([
      'Q1 Leadership',
      'Q1 Onboarding course',
      'Q1 Poster',
      'Q1 One-pager'
    ])
  })

  it('returns at most 8 titles', () => {
    for (let i = 0; i < 10; i++) seed(`Module ${i}`, 'course', i)
    expect(repo.titleSuggestions('Module')).toHaveLength(8)
  })

  it('treats % and _ in the prefix as literal characters', () => {
    seed('100% Compliance', 'course', 1)
    seed('1000 Days', 'course', 2)
    seed('A_B', 'course', 3)
    seed('AXB', 'course', 4)
    expect(repo.titleSuggestions('100%')).toEqual(['100% Compliance'])
    expect(repo.titleSuggestions('A_')).toEqual(['A_B'])
  })

  it('skips empty titles and deleted tasks', () => {
    seed('', 'course', 1)
    at(2026, 12, 17, 9, 2)
    const gone = repo.create(input({ title: 'Deleted title' }))
    repo.remove(gone.id)
    expect(repo.titleSuggestions('')).toEqual([])
  })
})

describe('purgeDeleted', () => {
  it('permanently removes tasks deleted more than 30 days ago and keeps the rest', () => {
    at(2026, 11, 1)
    const old = repo.create(input({ taskName: 'Old' }))
    repo.remove(old.id)
    at(2026, 12, 10)
    const recent = repo.create(input({ taskName: 'Recent' }))
    repo.remove(recent.id)
    const live = repo.create(input({ taskName: 'Live' }))

    at(2026, 12, 17)
    expect(repo.purgeDeleted()).toBe(1)

    const ids = db.prepare('SELECT id FROM tasks ORDER BY id').pluck().all()
    expect(ids).toEqual([recent.id, live.id])
  })
})
