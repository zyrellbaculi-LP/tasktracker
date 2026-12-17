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

/** What system.dataPath answers in tests. */
export const DATA_PATH = '%AppData%\\TaskTracker\\tasktracker.db'

export interface FakeApi extends Api {
  /** Current stored settings, read from the database. */
  readonly stored: Settings
  /** Every theme class sent to the main process, in order. */
  titleBarThemes: ThemeClass[]
  /** Make the next settings.set call fail. */
  failNextSet: boolean
}

export function createFakeApi(initial: Partial<Settings> = {}): FakeApi {
  const db = openDatabase(':memory:')
  const settingsRepo = createSettingsRepo(db)
  const handlers = new Map<string, Handler>()
  const registrar: IpcRegistrar = {
    handle: (channel, handler) => {
      handlers.set(channel, handler as Handler)
    }
  }
  const titleBarThemes: ThemeClass[] = []
  registerIpc(registrar, {
    tasks: createTaskRepo(db, () => new Date()),
    settings: settingsRepo,
    applyWindowTheme: (themeClass) => titleBarThemes.push(themeClass),
    onSettingChanged: () => undefined,
    dataPath: () => DATA_PATH
  })

  for (const [key, value] of Object.entries(initial)) settingsRepo.set(key as never, value as never)

  /** Like ipcRenderer.invoke: async, and errors arrive as rejections. */
  const invoke = async <T>(channel: Channel, ...args: unknown[]): Promise<T> =>
    (await handlers.get(channel)!({}, ...args)) as T

  const fake: FakeApi = {
    get stored() {
      return settingsRepo.getAll()
    },
    titleBarThemes,
    failNextSet: false,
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
    }
  }
  return fake
}

/** Installs a fake as window.api (the real one is read-only, set by the preload). */
export function installFakeApi(initial: Partial<Settings> = {}): FakeApi {
  const fake = createFakeApi(initial)
  Object.defineProperty(window, 'api', { value: fake, configurable: true, writable: true })
  return fake
}
