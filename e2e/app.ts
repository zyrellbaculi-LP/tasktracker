import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test'
import type { Api } from '../src/shared/types'

export interface Launched {
  app: ElectronApplication
  page: Page
  exportDir: string
  /** Console errors and warnings since the window opened (CSP violations are reported here). */
  consoleProblems: string[]
  close(): Promise<void>
}

/**
 * Starts the built app on a fresh, empty data folder, with exports written to a temp
 * folder instead of a save dialog (see src/main/testHooks.ts). Real data is never touched.
 */
export async function launchApp(): Promise<Launched> {
  const root = mkdtempSync(join(tmpdir(), 'tasktracker-e2e-'))
  const userData = join(root, 'data')
  const exportDir = join(root, 'exports')
  mkdirSync(exportDir)
  // Drop the dev-server URL (load the built page) and anything that would start Electron as plain Node.
  const inherited = Object.entries(process.env).filter(
    (entry): entry is [string, string] => entry[1] !== undefined && !['ELECTRON_RENDERER_URL', 'ELECTRON_RUN_AS_NODE'].includes(entry[0])
  )
  const env = { ...Object.fromEntries(inherited), TASKTRACKER_USER_DATA: userData, TASKTRACKER_EXPORT_DIR: exportDir }
  const app = await electron.launch({ args: ['.'], cwd: join(__dirname, '..'), env })
  const page = await app.firstWindow()
  const consoleProblems: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') consoleProblems.push(message.text())
  })
  await page.getByRole('heading', { name: 'Log a task' }).waitFor()
  return {
    app,
    page,
    exportDir,
    consoleProblems,
    async close() {
      await app.close()
      rmSync(root, { recursive: true, force: true })
    }
  }
}

/** The preload bridge, typed, for use inside `page.evaluate`. */
export type WindowWithApi = Window & { api: Api }
