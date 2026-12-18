import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SCHEMA_VERSION } from '../src/main/db'
import { DataStore, inspectBackup } from '../src/main/store'

let dir: string
let stores: DataStore[]

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'tt-store-'))
  stores = []
})
afterEach(() => {
  for (const store of stores) store.close()
  rmSync(dir, { recursive: true, force: true })
})

const clock = () => new Date(2026, 11, 17, 9, 42)
function open(folder: string): DataStore {
  const store = new DataStore(join(folder, 'tasktracker.db'), { now: clock })
  stores.push(store)
  return store
}
const task = (taskName: string) => ({ taskName, type: 'course' as const, title: '', notes: '' })
const names = (store: DataStore) => store.tasks.byRange('0001-01-01', '9999-12-31').map((t) => t.taskName)

describe('DataStore', () => {
  it('opens a fresh data file with repositories', () => {
    const store = open(dir)
    store.tasks.create(task('First'))
    expect(names(store)).toEqual(['First'])
    expect(store.settings.getAll()['theme.palette']).toBe('indigo')
  })
})

describe('backup', () => {
  it('writes a complete, valid copy', async () => {
    const store = open(dir)
    store.tasks.create(task('Kept'))
    store.settings.set('profile.username', 'Zyzy')
    const file = join(dir, 'backup.db')
    await store.backupTo(file)

    expect(inspectBackup(file)).toEqual({ taskCount: 1, version: SCHEMA_VERSION })
    const copy = new Database(file, { readonly: true })
    expect(copy.prepare('SELECT task_name FROM tasks').pluck().all()).toEqual(['Kept'])
    copy.close()
  })
})

describe('inspectBackup', () => {
  it('refuses a file that is not a database', () => {
    const file = join(dir, 'notes.db')
    writeFileSync(file, 'hello, this is not SQLite')
    expect(() => inspectBackup(file)).toThrow('This file isn’t a TaskTracker backup.')
  })

  it('refuses a database without TaskTracker tables', () => {
    const file = join(dir, 'other.db')
    const other = new Database(file)
    other.exec('CREATE TABLE photos (id INTEGER)')
    other.close()
    expect(() => inspectBackup(file)).toThrow('This file isn’t a TaskTracker backup.')
  })

  it('refuses a backup from a newer version of the app', async () => {
    const store = open(dir)
    const file = join(dir, 'newer.db')
    await store.backupTo(file)
    const newer = new Database(file)
    newer.pragma(`user_version = ${SCHEMA_VERSION + 1}`)
    newer.close()
    expect(() => inspectBackup(file)).toThrow(/newer version of TaskTracker/)
  })

  it('refuses a missing file', () => {
    expect(() => inspectBackup(join(dir, 'nope.db'))).toThrow('The backup file couldn’t be found.')
  })

  it('leaves no -wal or -shm files beside the backup', async () => {
    const store = open(dir)
    const sub = mkdtempSync(join(dir, 'b-'))
    const file = join(sub, 'b.db')
    await store.backupTo(file)
    inspectBackup(file)
    expect(readdirSync(sub)).toEqual(['b.db'])
  })
})

describe('restoreFrom', () => {
  it('replaces the data with the backup and keeps a safety copy of what was there', async () => {
    const store = open(dir)
    store.tasks.create(task('From backup'))
    const backup = join(dir, 'backup.db')
    await store.backupTo(backup)
    store.tasks.create(task('Added after the backup'))

    const { safetyBackup } = await store.restoreFrom(backup)

    expect(names(store)).toEqual(['From backup'])
    expect(existsSync(safetyBackup)).toBe(true)
    expect(inspectBackup(safetyBackup).taskCount).toBe(2)
    // The repositories still work after the swap.
    store.tasks.create(task('After restore'))
    expect(names(store)).toEqual(['From backup', 'After restore'])
  })

  it('restores into a fresh, empty data folder', async () => {
    const original = open(dir)
    original.tasks.create(task('Carried over'))
    original.settings.set('profile.username', 'Zyzy')
    const backup = join(dir, 'backup.db')
    await original.backupTo(backup)

    const fresh = open(mkdtempSync(join(dir, 'fresh-')))
    expect(names(fresh)).toEqual([])
    await fresh.restoreFrom(backup)
    expect(names(fresh)).toEqual(['Carried over'])
    expect(fresh.settings.getAll()['profile.username']).toBe('Zyzy')
  })

  it('does not replay old WAL contents onto the restored data', async () => {
    const store = open(dir)
    const backup = join(dir, 'backup.db')
    await store.backupTo(backup)
    // Writes that may still sit in the -wal file when restore starts.
    for (let i = 0; i < 20; i++) store.tasks.create(task(`Pending ${i}`))

    await store.restoreFrom(backup)
    expect(names(store)).toEqual([])
    const check = store.db.pragma('integrity_check', { simple: true })
    expect(check).toBe('ok')
  })

  it('a bad backup changes nothing', async () => {
    const store = open(dir)
    store.tasks.create(task('Still here'))
    const bad = join(dir, 'bad.db')
    writeFileSync(bad, 'garbage')
    await expect(store.restoreFrom(bad)).rejects.toThrow('This file isn’t a TaskTracker backup.')
    expect(names(store)).toEqual(['Still here'])
  })

  it('safety backups go in a backups folder next to the data', async () => {
    const store = open(dir)
    const backup = join(dir, 'backup.db')
    await store.backupTo(backup)
    const { safetyBackup } = await store.restoreFrom(backup)
    expect(safetyBackup).toBe(join(dir, 'backups', 'TaskTracker-before-restore-2026-12-17-094200.db'))
  })
})
