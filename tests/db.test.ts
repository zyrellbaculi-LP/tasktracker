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
