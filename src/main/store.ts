/**
 * The open database and its repositories, plus backup and restore (PLAN 10).
 *
 * Restore is WAL-aware: the current data is checkpointed and closed, its -wal and
 * -shm files are deleted (left behind, SQLite would replay them onto the restored
 * file and corrupt it), and the backup is copied to a temp file (with SQLite's
 * backup API, so a live file's -wal contents come along) and renamed into place.
 * A safety copy of the current data is taken first, and put back if the restored
 * file won't open. If the swap itself fails, the old data is simply reopened.
 */
import { copyFileSync, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import Database from 'better-sqlite3'
import { format } from 'date-fns'
import { openDatabase, SCHEMA_VERSION } from './db'
import { createSettingsRepo, type SettingsRepo } from './repo/settings'
import { createTaskRepo, type TaskRepo } from './repo/tasks'

const removeSidecars = (file: string) => {
  rmSync(`${file}-wal`, { force: true })
  rmSync(`${file}-shm`, { force: true })
}

const NOT_A_BACKUP = 'This file isn’t a TaskTracker backup.'

/** SQLite's codes for a file that is not a database, or is corrupt. */
const DAMAGED_CODES = new Set(['SQLITE_NOTADB', 'SQLITE_CORRUPT'])

/** True when opening the data failed because the file itself is damaged. */
export function isDamagedDatabase(error: unknown): boolean {
  return error instanceof Database.SqliteError && DAMAGED_CODES.has(error.code.split('_').slice(0, 2).join('_'))
}

/**
 * Moves a damaged data file (and its -wal/-shm) aside under a dated name, so a fresh
 * one can start in its place. Returns where it went; nothing is deleted.
 */
export function moveAside(file: string, now: Date): string {
  const stem = basename(file, extname(file))
  const kept = join(dirname(file), `${stem}-damaged-${format(now, 'yyyy-MM-dd-HHmmss')}${extname(file)}`)
  renameSync(file, kept)
  removeSidecars(file)
  return kept
}

/** A problem with a backup file, worded for the user. */
export class BackupError extends Error {}

export interface BackupInfo {
  /** Tasks that are not deleted. */
  taskCount: number
  version: number
}

/** Opens a backup read-only and checks it is a TaskTracker database this app can use. */
export function inspectBackup(file: string): BackupInfo {
  if (!existsSync(file)) throw new BackupError('The backup file couldn’t be found.')
  const hadSidecars = existsSync(`${file}-wal`) || existsSync(`${file}-shm`)
  let db: Database.Database | undefined
  try {
    db = new Database(file, { readonly: true, fileMustExist: true })
    if (db.pragma('integrity_check', { simple: true }) !== 'ok') {
      throw new BackupError('This backup is damaged and can’t be restored.')
    }
    const tables = db.prepare<[], string>("SELECT name FROM sqlite_master WHERE type = 'table'").pluck().all()
    if (!tables.includes('tasks') || !tables.includes('settings')) throw new BackupError(NOT_A_BACKUP)
    const version = db.pragma('user_version', { simple: true }) as number
    if (version > SCHEMA_VERSION) {
      throw new BackupError('This backup was made by a newer version of TaskTracker. Update the app, then restore it.')
    }
    const taskCount = db.prepare<[], number>('SELECT count(*) FROM tasks WHERE deleted_at IS NULL').pluck().get() ?? 0
    return { taskCount, version }
  } catch (error) {
    if (error instanceof BackupError) throw error
    throw new BackupError(NOT_A_BACKUP)
  } finally {
    db?.close()
    // A WAL-mode file grows -wal/-shm files when opened; don't leave ours behind.
    if (!hadSidecars) removeSidecars(file)
  }
}

/**
 * Copies a database file with SQLite's online backup, which includes changes still
 * in its -wal file (a plain file copy would drop them), as one standalone file.
 */
async function copyDatabase(source: string, target: string): Promise<void> {
  const hadSidecars = existsSync(`${source}-wal`) || existsSync(`${source}-shm`)
  const db = new Database(source, { readonly: true, fileMustExist: true })
  try {
    await db.backup(target)
  } catch {
    throw new BackupError(NOT_A_BACKUP)
  } finally {
    db.close()
    if (!hadSidecars) removeSidecars(source)
  }
  const copy = new Database(target)
  try {
    copy.pragma('journal_mode = DELETE')
  } finally {
    copy.close()
  }
  removeSidecars(target)
}

export interface DataStoreOptions {
  /** Clock for task times and safety backup names. */
  now?: () => Date
  /** File moves used by restore; tests replace them to simulate a locked file. */
  fileOps?: { rename?: typeof renameSync; copy?: typeof copyFileSync }
}

export class DataStore {
  db!: Database.Database
  tasks!: TaskRepo
  settings!: SettingsRepo
  private readonly now: () => Date
  private readonly rename: typeof renameSync
  private readonly copy: typeof copyFileSync

  constructor(
    readonly file: string,
    options: DataStoreOptions = {}
  ) {
    this.now = options.now ?? (() => new Date())
    this.rename = options.fileOps?.rename ?? renameSync
    this.copy = options.fileOps?.copy ?? copyFileSync
    this.open()
  }

  private open(): void {
    this.db = openDatabase(this.file)
    this.tasks = createTaskRepo(this.db, this.now)
    this.settings = createSettingsRepo(this.db)
  }

  close(): void {
    if (this.db.open) this.db.close()
  }

  /** A complete, consistent copy of the live database (SQLite online backup), as one standalone file. */
  async backupTo(target: string): Promise<void> {
    await this.db.backup(target)
    const copy = new Database(target)
    try {
      copy.pragma('journal_mode = DELETE')
    } finally {
      copy.close()
    }
    removeSidecars(target)
  }

  /** Replaces the data with a backup. Returns where the safety copy of the old data went. */
  async restoreFrom(source: string): Promise<{ safetyBackup: string }> {
    inspectBackup(source)

    const folder = join(dirname(this.file), 'backups')
    mkdirSync(folder, { recursive: true })
    const safetyBackup = join(folder, `TaskTracker-before-restore-${format(this.now(), 'yyyy-MM-dd-HHmmss')}.db`)
    await this.backupTo(safetyBackup)

    // Copy next to the data file so the final rename stays on one drive, and check the copy.
    const temp = `${this.file}.restore-tmp`
    try {
      await copyDatabase(source, temp)
      inspectBackup(temp)
    } catch (error) {
      rmSync(temp, { force: true })
      removeSidecars(temp)
      throw error
    }

    this.db.pragma('wal_checkpoint(TRUNCATE)')
    this.close()
    removeSidecars(this.file)

    let swapped = false
    try {
      this.rename(temp, this.file)
      swapped = true
      this.open()
    } catch (error) {
      rmSync(temp, { force: true })
      if (swapped) {
        // The restored file won't open: put the old data back.
        this.close()
        removeSidecars(this.file)
        try {
          this.copy(safetyBackup, this.file)
        } catch {
          // Keep going: reopening below is what matters, and the safety copy stays.
        }
      }
      // If the swap failed, the old file was never touched; just reopen it.
      this.open()
      throw error
    }
    return { safetyBackup }
  }
}
