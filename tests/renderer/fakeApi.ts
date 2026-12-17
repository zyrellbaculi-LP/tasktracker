/**
 * In-memory stand-in for window.api, for component tests. It keeps state like the
 * real main process would and records calls, so tests assert on behaviour.
 */
import { DEFAULT_SETTINGS, type Api, type SettingKey, type Settings, type Task } from '@shared/types'
import type { ThemeClass } from '@shared/theme'

export interface FakeApi extends Api {
  /** Current stored settings. */
  stored: Settings
  /** Every theme class sent to the main process, in order. */
  titleBarThemes: ThemeClass[]
  /** Make the next settings.set call fail. */
  failNextSet: boolean
  tasksStore: Task[]
}

export function createFakeApi(initial: Partial<Settings> = {}): FakeApi {
  const fake: FakeApi = {
    stored: { ...DEFAULT_SETTINGS, ...initial },
    titleBarThemes: [],
    failNextSet: false,
    tasksStore: [],
    tasks: {
      create: async () => {
        throw new Error('fake tasks.create not implemented yet')
      },
      update: async () => {
        throw new Error('fake tasks.update not implemented yet')
      },
      remove: async () => undefined,
      restore: async () => {
        throw new Error('fake tasks.restore not implemented yet')
      },
      byDate: async (date) => fake.tasksStore.filter((t) => t.date === date),
      byRange: async (from, to) => fake.tasksStore.filter((t) => t.date >= from && t.date <= to),
      countsByDate: async () => ({}),
      titleSuggestions: async () => []
    },
    settings: {
      getAll: async () => ({ ...fake.stored }),
      set: async <K extends SettingKey>(key: K, value: Settings[K]) => {
        if (fake.failNextSet) {
          fake.failNextSet = false
          throw new Error('Invalid input for settings:set')
        }
        fake.stored = { ...fake.stored, [key]: value }
        return value
      }
    },
    system: {
      setTitleBarTheme: async (themeClass) => {
        fake.titleBarThemes.push(themeClass)
      }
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
