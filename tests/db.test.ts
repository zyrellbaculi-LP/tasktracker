import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, describe, expect, it } from 'vitest'
import { SCHEMA_VERSION, openDatabase } from '../src/main/db'

const dirs: string[] = []
const tempFile = () => {
  const dir = mkdtempSync(join(tmpdir(), 'tasktracker-db-'))
  dirs.push(dir)
  return join(dir, 'tasktracker.db')
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

const tableNames = (db: Database.Database) =>
  db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .pluck()
    .all()

describe('openDatabase', () => {
  it('creates the schema and stamps the schema version', () => {
    const db = openDatabase(':memory:')
    expect(tableNames(db)).toEqual(['settings', 'tasks'])
    expect(db.pragma('user_version', { simple: true })).toBe(SCHEMA_VERSION)
    db.close()
  })

  it('uses WAL journaling for a file database', () => {
    const db = openDatabase(tempFile())
    expect(db.pragma('journal_mode', { simple: true })).toBe('wal')
    db.close()
  })

  it('reopens an existing database without re-running migrations', () => {
    const file = tempFile()
    const first = openDatabase(file)
    first
      .prepare(
        `INSERT INTO tasks (task_name, type, date, time, week_key, created_at, updated_at)
         VALUES ('Kept', 'course', '2026-12-17', '09:00', '2026-W51', 'x', 'x')`
      )
      .run()
    first.close()

    const second = openDatabase(file)
    expect(second.prepare('SELECT task_name FROM tasks').pluck().all()).toEqual(['Kept'])
    second.close()
  })

  it('refuses a database written by a newer version of the app', () => {
    const file = tempFile()
    const raw = new Database(file)
    raw.pragma(`user_version = ${SCHEMA_VERSION + 1}`)
    raw.close()
    expect(() => openDatabase(file)).toThrow(/newer/i)
  })

  it('enforces the task constraints from the schema', () => {
    const db = openDatabase(':memory:')
    const insert = db.prepare(
      `INSERT INTO tasks (task_name, type, date, time, week_key, created_at, updated_at)
       VALUES (?, ?, '2026-12-17', '09:00', '2026-W51', 'x', 'x')`
    )
    expect(() => insert.run('   ', 'course')).toThrow(/CHECK/)
    expect(() => insert.run('Ok', 'video')).toThrow(/CHECK/)
    db.close()
  })
})

describe('migration 2: profile and onboarding', () => {
  const PNG = 'data:image/png;base64,iVBORw0KGgo='

  /** A database as version 1 left it: the given raw settings rows, and some tasks. */
  const v1Database = (settings: Record<string, string>, tasks: { deleted?: boolean }[] = []) => {
    const file = tempFile()
    const db = openDatabase(file)
    db.prepare('DELETE FROM settings').run()
    for (const [key, value] of Object.entries(settings)) {
      db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run(key, value)
    }
    for (const task of tasks) {
      db.prepare(
        `INSERT INTO tasks (task_name, type, date, time, week_key, created_at, updated_at, deleted_at)
         VALUES ('Old', 'course', '2026-12-17', '09:00', '2026-W51', 'x', 'x', ?)`
      ).run(task.deleted ? 'x' : null)
    }
    db.pragma('user_version = 1')
    db.close()
    return file
  }

  const settingsAfterUpgrade = (file: string) => {
    const db = openDatabase(file)
    const rows = db.prepare<[], { key: string; value: string }>('SELECT key, value FROM settings').all()
    db.close()
    return Object.fromEntries(rows.map(({ key, value }) => [key, JSON.parse(value) as unknown]))
  }

  const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/

  it('wraps an old photo avatar in the tagged image form', () => {
    const settings = settingsAfterUpgrade(v1Database({ 'profile.avatar': JSON.stringify(PNG) }))
    expect(settings['profile.avatar']).toEqual({ kind: 'image', dataUrl: PNG })
  })

  it('leaves a null avatar alone', () => {
    const settings = settingsAfterUpgrade(v1Database({ 'profile.avatar': 'null' }))
    expect(settings['profile.avatar']).toBeNull()
  })

  it('marks onboarding done when a username was saved', () => {
    const settings = settingsAfterUpgrade(v1Database({ 'profile.username': '"Zyzy"' }))
    expect(settings['profile.username']).toBe('Zyzy')
    expect(settings['onboarding.completedAt']).toMatch(ISO)
  })

  it('treats the old default "User" as unset when there are no tasks', () => {
    const settings = settingsAfterUpgrade(v1Database({ 'profile.username': '"User"' }, [{ deleted: true }]))
    expect(settings).not.toHaveProperty('profile.username')
    expect(settings).not.toHaveProperty('onboarding.completedAt')
  })

  it('keeps "User" when tasks exist', () => {
    const settings = settingsAfterUpgrade(v1Database({ 'profile.username': '"User"' }, [{}]))
    expect(settings['profile.username']).toBe('User')
    expect(settings['onboarding.completedAt']).toMatch(ISO)
  })

  it('saves the old default name for an install that has tasks but never set one', () => {
    const settings = settingsAfterUpgrade(v1Database({}, [{}]))
    expect(settings['profile.username']).toBe('User')
    expect(settings['onboarding.completedAt']).toMatch(ISO)
  })

  it('leaves a fresh database needing onboarding', () => {
    expect(settingsAfterUpgrade(v1Database({}))).toEqual({})
  })
})
