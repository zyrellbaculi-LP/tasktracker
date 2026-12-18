/**
 * Backup, restore and exports (PLAN 10). Electron's dialogs, PDF rendering and the
 * shell come in as dependencies, so this logic is tested without a window.
 */
import { renameSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { format } from 'date-fns'
import { toIsoDate, weekRange } from '@shared/week'
import { weekPdfName, weekReportHtml } from './export/report'
import { allTasksXlsx, allXlsxName, weekXlsx, weekXlsxName } from './export/xlsx'
import { inspectBackup, type DataStore } from './store'

export interface FileFilter {
  name: string
  extensions: string[]
}

export interface DataServiceDeps {
  store: DataStore
  now: () => Date
  /** A save dialog. Resolves to null when cancelled. */
  pickSavePath(defaultName: string, filter: FileFilter): Promise<string | null>
  /** An open dialog for a backup file. Resolves to null when cancelled. */
  pickOpenPath(): Promise<string | null>
  /** Asks before replacing the data. */
  confirmRestore(backup: { file: string; taskCount: number }): Promise<boolean>
  /** Prints a standalone HTML page to PDF. */
  renderPdf(html: string): Promise<Uint8Array>
  /** Runs after a restore, e.g. to reload the window. */
  afterRestore(): void
  /** Shows a file in Explorer. */
  reveal(path: string): void
}

export interface DataService {
  /** Returns where the backup was saved, or null when cancelled. */
  backup(): Promise<string | null>
  /** Returns true when the data was replaced. */
  restore(): Promise<boolean>
  exportWeekXlsx(weekKey: string): Promise<string | null>
  exportWeekPdf(weekKey: string): Promise<string | null>
  exportAllXlsx(): Promise<string | null>
  /** Shows a file this service wrote in Explorer. Returns false for any other path. */
  showInFolder(path: string): boolean
}

const BACKUP_FILTER: FileFilter = { name: 'TaskTracker backup', extensions: ['db'] }
const XLSX_FILTER: FileFilter = { name: 'Excel workbook', extensions: ['xlsx'] }
const PDF_FILTER: FileFilter = { name: 'PDF document', extensions: ['pdf'] }

/** Writes next to the target, then renames, so a failed write never leaves half a file. */
function writeAtomically(target: string, bytes: Uint8Array): void {
  const temp = `${target}.tmp-${process.pid}`
  try {
    writeFileSync(temp, bytes)
    renameSync(temp, target)
  } finally {
    rmSync(temp, { force: true })
  }
}

const key = (path: string) => resolve(path).toLowerCase()

export function createDataService(deps: DataServiceDeps): DataService {
  const written = new Set<string>()

  async function save(defaultName: string, filter: FileFilter, write: (target: string) => Promise<void>) {
    const target = await deps.pickSavePath(defaultName, filter)
    if (!target) return null
    await write(target)
    written.add(key(target))
    return target
  }

  const weekTasks = (weekKey: string) => {
    const { start, end } = weekRange(weekKey)
    return deps.store.tasks.byRange(toIsoDate(start), toIsoDate(end))
  }
  /** The report's "Prepared by", once a name has been set. */
  const reportProfile = () => {
    const settings = deps.store.settings.getAll()
    const name = settings['profile.username']
    return name ? { name, avatar: settings['profile.avatar'] } : undefined
  }

  return {
    backup: () =>
      save(`TaskTracker-backup-${format(deps.now(), 'yyyy-MM-dd')}.db`, BACKUP_FILTER, async (target) => {
        const temp = `${target}.tmp-${process.pid}`
        try {
          await deps.store.backupTo(temp)
          renameSync(temp, target)
        } finally {
          rmSync(temp, { force: true })
        }
      }),

    async restore() {
      const file = await deps.pickOpenPath()
      if (!file) return false
      const { taskCount } = inspectBackup(file)
      if (!(await deps.confirmRestore({ file, taskCount }))) return false
      await deps.store.restoreFrom(file)
      deps.afterRestore()
      return true
    },

    exportWeekXlsx: (weekKey) =>
      save(weekXlsxName(weekKey), XLSX_FILTER, async (target) => writeAtomically(target, await weekXlsx(weekKey, weekTasks(weekKey)))),

    exportWeekPdf: (weekKey) =>
      save(weekPdfName(weekKey), PDF_FILTER, async (target) =>
        writeAtomically(target, await deps.renderPdf(weekReportHtml(weekKey, weekTasks(weekKey), deps.now(), reportProfile())))
      ),

    exportAllXlsx: () =>
      save(allXlsxName(deps.now()), XLSX_FILTER, async (target) =>
        writeAtomically(target, await allTasksXlsx(deps.store.tasks.byRange('0001-01-01', '9999-12-31')))
      ),

    showInFolder(path) {
      if (!written.has(key(path))) return false
      deps.reveal(path)
      return true
    }
  }
}
