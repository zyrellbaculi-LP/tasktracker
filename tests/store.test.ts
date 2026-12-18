import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SCHEMA_VERSION } from '../src/main/db'
import { DataStore, inspectBackup, isDamagedDatabase, moveAside } from '../src/main/store'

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

  it('restores a live database file together with its -wal contents', async () => {
    const store = open(dir)
    // Another copy of the app, still open: its newest writes are only in its -wal file.
    const other = open(mkdtempSync(join(dir, 'other-')))
    for (const name of ['One', 'Two', 'Three']) other.tasks.create(task(name))
    expect(existsSync(`${other.file}-wal`)).toBe(true)
    expect(inspectBackup(other.file).taskCount).toBe(3)

    await store.restoreFrom(other.file)
    expect(names(store)).toEqual(['One', 'Two', 'Three'])
  })

  it('if the swap and the fallback copy both fail, the old data stays open and usable', async () => {
    const store = new DataStore(join(dir, 'tasktracker.db'), {
      now: clock,
      fileOps: {
        rename: () => {
          throw new Error('EBUSY: resource busy or locked')
        },
        copy: () => {
          throw new Error('EBUSY: resource busy or locked')
        }
      }
    })
    stores.push(store)
    store.tasks.create(task('Still here'))
    const backup = join(dir, 'backup.db')
    await store.backupTo(backup)
    store.tasks.create(task('Also here'))

    await expect(store.restoreFrom(backup)).rejects.toThrow('EBUSY')
    expect(names(store)).toEqual(['Still here', 'Also here'])
    expect(existsSync(`${store.file}.restore-tmp`)).toBe(false)
  })

  it('safety backups go in a backups folder next to the data', async () => {
    const store = open(dir)
    const backup = join(dir, 'backup.db')
    await store.backupTo(backup)
    const { safetyBackup } = await store.restoreFrom(backup)
    expect(safetyBackup).toBe(join(dir, 'backups', 'TaskTracker-before-restore-2026-12-17-094200.db'))
  })
})

describe('a damaged data file at startup', () => {
  it('is recognised as damaged, unlike other errors', () => {
    const file = join(dir, 'tasktracker.db')
    writeFileSync(file, 'this is not a database, just some text that is long enough to have a header')
    let caught: unknown
    try {
      open(dir)
    } catch (error) {
      caught = error
    }
    expect(isDamagedDatabase(caught)).toBe(true)
    expect(isDamagedDatabase(new Error('This data was made by a newer version of TaskTracker.'))).toBe(false)
  })

  it('moveAside keeps the damaged file under a dated name and frees the data path', () => {
    const file = join(dir, 'tasktracker.db')
    writeFileSync(file, 'damaged')
    writeFileSync(`${file}-wal`, 'wal')
    const kept = moveAside(file, clock())
    expect(kept).toBe(join(dir, 'tasktracker-damaged-2026-12-17-094200.db'))
    expect(existsSync(kept)).toBe(true)
    expect(existsSync(file)).toBe(false)
    expect(existsSync(`${file}-wal`)).toBe(false)
    // A fresh store can now open in its place.
    expect(names(open(dir))).toEqual([])
  })
})
