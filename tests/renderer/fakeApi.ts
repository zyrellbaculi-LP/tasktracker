/**
 * window.api for component tests, backed by the REAL main-process code: the zod-
 * validated IPC handlers and the repositories, over an in-memory SQLite database.
 * Only Electron's transport is skipped. Task times come from `new Date()`, so tests
 * control them with vi.setSystemTime.
 */
import { openDatabase } from '../../src/main/db'
import { registerIpc, type IpcRegistrar } from '../../src/main/ipc'
import { createSettingsRepo } from '../../src/main/repo/settings'
import { createTaskRepo } from '../../src/main/repo/tasks'
import { CHANNELS, type Channel } from '@shared/ipc'
import type { ThemeClass } from '@shared/theme'
import type { Api, Settings } from '@shared/types'

type Handler = (event: unknown, ...args: unknown[]) => unknown
type DataTool = 'backup' | 'restore' | 'exportWeekXlsx' | 'exportWeekPdf' | 'exportAllXlsx'

/** What system.dataPath answers in tests. */
export const DATA_PATH = '%AppData%\\TaskTracker\\tasktracker.db'

export interface FakeApi extends Api {
  /** Current stored settings, read from the database. */
  readonly stored: Settings
  /** Every theme class sent to the main process, in order. */
  titleBarThemes: ThemeClass[]
  /** Make the next settings.set call fail. */
  failNextSet: boolean
  /** What each data tool answers next (a path, null for "cancelled", or an Error to throw). */
  dataAnswers: Partial<Record<DataTool, string | boolean | null | Error>>
  /** Every data tool call, in order. */
  dataCalls: unknown[][]
  /** Fires the tray's "Log a task…" as the main process would. */
  emitNewTask(): void
  /** How many "Log a task…" listeners are subscribed. */
  newTaskListenerCount(): number
  /** What profile.pickImage answers next (a data URL, null for "cancelled", or an Error). */
  pickImageAnswer: string | null | Error
  /** Every onboarding.complete call that succeeded. */
  onboardingCalls: unknown[]
}

export interface FakeApiOptions {
  /**
   * Whether first-run setup is already done (the default, as for every existing
   * install): the username defaults to "User" and completedAt is set. Pass false
   * to start on the Welcome screen.
   */
  onboarded?: boolean
}

export function createFakeApi(initial: Partial<Settings> = {}, { onboarded = true }: FakeApiOptions = {}): FakeApi {
  const db = openDatabase(':memory:')
  const settingsRepo = createSettingsRepo(db)
  const handlers = new Map<string, Handler>()
  const registrar: IpcRegistrar = {
    handle: (channel, handler) => {
      handlers.set(channel, handler as Handler)
    }
  }
  const titleBarThemes: ThemeClass[] = []
  const dataAnswers: FakeApi['dataAnswers'] = {}
  const dataCalls: unknown[][] = []
  const newTaskListeners = new Set<() => void>()
  const onboardingCalls: unknown[] = []
  const tool =
    (name: DataTool, fallback: string | boolean | null) =>
    async (...args: unknown[]) => {
      dataCalls.push([name, ...args])
      const answer = name in dataAnswers ? dataAnswers[name] : fallback
      if (answer instanceof Error) throw answer
      return answer
    }
  registerIpc(registrar, {
    tasks: createTaskRepo(db, () => new Date()),
    settings: settingsRepo,
    applyWindowTheme: (themeClass) => titleBarThemes.push(themeClass),
    onSettingChanged: () => undefined,
    dataPath: () => DATA_PATH,
    now: () => new Date(),
    onOnboardingComplete: () => undefined,
    profile: {
      pickImage: async () => {
        // Read when called, after `fake` below exists.
        const answer = fake.pickImageAnswer
        if (answer instanceof Error) throw answer
        return answer
      }
    },
    data: {
      backup: tool('backup', 'C:\\Backups\\TaskTracker-backup-2026-12-17.db') as () => Promise<string | null>,
      restore: tool('restore', false) as () => Promise<boolean>,
      exportWeekXlsx: tool('exportWeekXlsx', 'C:\\Exports\\TaskTracker_2026-W51.xlsx') as (w: string) => Promise<string | null>,
      exportWeekPdf: tool('exportWeekPdf', 'C:\\Exports\\TaskTracker_2026-W51.pdf') as (w: string) => Promise<string | null>,
      exportAllXlsx: tool('exportAllXlsx', 'C:\\Exports\\TaskTracker_all_2026-12-17.xlsx') as () => Promise<string | null>,
      showInFolder: (path: string) => {
        dataCalls.push(['showInFolder', path])
        return true
      }
    }
  })

  const seeded: Partial<Settings> = onboarded
    ? { 'profile.username': 'User', 'onboarding.completedAt': '2026-12-01T09:00:00.000Z', ...initial }
    : initial
  for (const [key, value] of Object.entries(seeded)) settingsRepo.set(key as never, value as never)

  /** Like ipcRenderer.invoke: async, and errors arrive as rejections. */
  const invoke = async <T>(channel: Channel, ...args: unknown[]): Promise<T> =>
    (await handlers.get(channel)!({}, ...args)) as T

  const fake: FakeApi = {
    pickImageAnswer: null,
    onboardingCalls,
    get stored() {
      return settingsRepo.getAll()
    },
    titleBarThemes,
    failNextSet: false,
    dataAnswers,
    dataCalls,
    tasks: {
      create: (input) => invoke(CHANNELS.tasksCreate, input),
      update: (id, patch) => invoke(CHANNELS.tasksUpdate, id, patch),
      remove: (id) => invoke(CHANNELS.tasksRemove, id),
      restore: (id) => invoke(CHANNELS.tasksRestore, id),
      byDate: (date) => invoke(CHANNELS.tasksByDate, date),
      byRange: (from, to) => invoke(CHANNELS.tasksByRange, from, to),
      countsByDate: (from, to) => invoke(CHANNELS.tasksCountsByDate, from, to),
      titleSuggestions: (prefix, type) =>
        type === undefined
          ? invoke(CHANNELS.tasksTitleSuggestions, prefix)
          : invoke(CHANNELS.tasksTitleSuggestions, prefix, type)
    },
    settings: {
      getAll: () => invoke(CHANNELS.settingsGetAll),
      set: async (key, value) => {
        if (fake.failNextSet) {
          fake.failNextSet = false
          throw new Error('Invalid input for settings:set')
        }
        return invoke(CHANNELS.settingsSet, key, value)
      }
    },
    system: {
      setTitleBarTheme: (themeClass) => invoke(CHANNELS.systemSetTitleBarTheme, themeClass),
      dataPath: () => invoke(CHANNELS.systemDataPath)
    },
    app: {
      onNewTask: (listener) => {
        newTaskListeners.add(listener)
        return () => newTaskListeners.delete(listener)
      }
    },
    emitNewTask: () => {
      for (const listener of newTaskListeners) listener()
    },
    newTaskListenerCount: () => newTaskListeners.size,
    onboarding: {
      status: () => invoke(CHANNELS.onboardingStatus),
      complete: async (input) => {
        await invoke(CHANNELS.onboardingComplete, input)
        onboardingCalls.push(input)
      }
    },
    profile: {
      pickImage: () => invoke(CHANNELS.profilePickImage)
    },
    data: {
      backup: () => invoke(CHANNELS.dataBackup),
      restore: () => invoke(CHANNELS.dataRestore),
      exportWeekXlsx: (weekKey) => invoke(CHANNELS.dataExportWeekXlsx, weekKey),
      exportWeekPdf: (weekKey) => invoke(CHANNELS.dataExportWeekPdf, weekKey),
      exportAllXlsx: () => invoke(CHANNELS.dataExportAllXlsx),
      showInFolder: (path) => invoke(CHANNELS.dataShowInFolder, path)
    }
  }
  return fake
}

/** Installs a fake as window.api (the real one is read-only, set by the preload). */
export function installFakeApi(initial: Partial<Settings> = {}, options: FakeApiOptions = {}): FakeApi {
  const fake = createFakeApi(initial, options)
  Object.defineProperty(window, 'api', { value: fake, configurable: true, writable: true })
  return fake
}
