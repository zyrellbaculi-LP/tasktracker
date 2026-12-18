import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test'
import type { Api } from '../src/shared/types'

export interface Launched {
  app: ElectronApplication
  page: Page
  /** Holds the data and export folders; pass it to a later launch to restart on the same data. */
  root: string
  exportDir: string
  /** Console errors and warnings since the window opened (CSP violations are reported here). */
  consoleProblems: string[]
  /** Quits the app; the temp folders are deleted unless `keepData`. */
  close(options?: { keepData?: boolean }): Promise<void>
}

export interface LaunchOptions {
  /**
   * 'complete' (the default) goes through first-run setup in the UI (name "E2E",
   * no picture) and waits for Today. 'show' stops on the Welcome screen.
   * 'done' expects setup to be done already (a restart on kept data).
   */
  onboarding?: 'complete' | 'show' | 'done'
  /** Reuse a previous run's folders (see Launched.root). */
  root?: string
  /** Extra command-line arguments, e.g. '--hidden'. */
  args?: string[]
}

/**
 * Starts the built app on a fresh, empty data folder, with exports written to a temp
 * folder instead of a save dialog (see src/main/testHooks.ts). Real data is never touched.
 */
export async function launchApp({ onboarding = 'complete', root: reuse, args = [] }: LaunchOptions = {}): Promise<Launched> {
  const root = reuse ?? mkdtempSync(join(tmpdir(), 'tasktracker-e2e-'))
  const userData = join(root, 'data')
  const exportDir = join(root, 'exports')
  mkdirSync(exportDir, { recursive: true })
  // Drop the dev-server URL (load the built page) and anything that would start Electron as plain Node.
  const inherited = Object.entries(process.env).filter(
    (entry): entry is [string, string] => entry[1] !== undefined && !['ELECTRON_RENDERER_URL', 'ELECTRON_RUN_AS_NODE'].includes(entry[0])
  )
  const env = { ...Object.fromEntries(inherited), TASKTRACKER_USER_DATA: userData, TASKTRACKER_EXPORT_DIR: exportDir }
  const app = await electron.launch({ args: ['.', ...args], cwd: join(__dirname, '..'), env })
  const page = await app.firstWindow()
  const consoleProblems: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') consoleProblems.push(message.text())
  })
  if (onboarding === 'done') {
    await page.getByRole('heading', { name: 'Log a task' }).waitFor()
  } else {
    await page.getByRole('heading', { name: 'First, what should we call you?' }).waitFor()
    if (onboarding === 'complete') await completeWelcome(page)
  }
  return {
    app,
    page,
    root,
    exportDir,
    consoleProblems,
    async close({ keepData = false } = {}) {
      await app.close()
      if (!keepData) rmSync(root, { recursive: true, force: true })
    }
  }
}

/** Fresh-install setup through the real Welcome screen: a name, Skip for now, Start tracking. */
export async function completeWelcome(page: Page, name = 'E2E'): Promise<void> {
  await page.getByRole('textbox', { name: 'Username' }).fill(name)
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await page.getByRole('button', { name: 'Start tracking' }).click()
  await page.getByRole('heading', { name: 'Log a task' }).waitFor()
}

/** The preload bridge, typed, for use inside `page.evaluate`. */
export type WindowWithApi = Window & { api: Api }
