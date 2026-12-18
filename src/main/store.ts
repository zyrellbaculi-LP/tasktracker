/**
 * The open database and its repositories, plus backup and restore (PLAN 10).
 *
 * Restore is WAL-aware: the current data is checkpointed and closed, its -wal and
 * -shm files are deleted (left behind, SQLite would replay them onto the restored
 * file and corrupt it), and the backup is copied to a temp file and renamed into
 * place. A safety copy of the current data is taken first, and put back if the
 * restored file won't open.
 */
import { copyFileSync, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import Database from 'better-sqlite3'
import { format } from 'date-fns'
import { openDatabase, SCHEMA_VERSION } from './db'
import { createSettingsRepo, type SettingsRepo } from './repo/settings'
import { createTaskRepo, type TaskRepo } from './repo/tasks'

const removeSidecars = (file: string) => {
  rmSync(`${file}-wal`, { force: true })
  rmSync(`${file}-shm`, { force: true })
}

const NOT_A_BACKUP ='This file isn’t a TaskTracker backup.'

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

export interface DataStoreOptions {
  /** Clock for task times and safety backup names. */
  now?: () => Date
}

export class DataStore {
  db!: Database.Database
  tasks!: TaskRepo
  settings!: SettingsRepo
  private readonly now: () => Date

  constructor(
    readonly file: string,
    options: DataStoreOptions = {}
  ) {
    this.now = options.now ?? (() => new Date())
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
    copyFileSync(source, temp)
    try {
      inspectBackup(temp)
    } catch (error) {
      rmSync(temp, { force: true })
      throw error
    }

    this.db.pragma('wal_checkpoint(TRUNCATE)')
    this.close()
    removeSidecars(this.file)

    try {
      renameSync(temp, this.file)
      this.open()
    } catch (error) {
      // Put the old data back rather than leave the app without any.
      rmSync(temp, { force: true })
      this.close()
      removeSidecars(this.file)
      copyFileSync(safetyBackup, this.file)
      this.open()
      throw error
    }
    return { safetyBackup }
  }
}
