/**
 * IPC handlers (PLAN section 6). Every argument from the renderer is validated with
 * zod before it reaches a repository; invalid input throws "Invalid input for <channel>".
 */
import type { IpcMain } from 'electron'
import { z } from 'zod'
import { CHANNELS, type Channel } from '@shared/ipc'
import { needsOnboarding } from '@shared/profile'
import { THEME_CLASSES, type ThemeClass } from '@shared/theme'
import { parseIsoDate, weekRange } from '@shared/week'
import type { SettingKey, Settings } from '@shared/types'
import type { DataService } from './data'
import type { SettingsRepo } from './repo/settings'
import type { TaskRepo } from './repo/tasks'
import { avatarSchema, isSettingKey, settingSchemas, usernameSchema } from './schemas'

export type IpcRegistrar = Pick<IpcMain, 'handle'>

/**
 * What the handlers use. `tasks` and `settings` are read on every call, because a
 * restore reopens the database and replaces them.
 */
export interface IpcDeps {
  tasks: TaskRepo
  settings: SettingsRepo
  /** Recolours the window background and title bar overlay for a theme. */
  applyWindowTheme: (themeClass: ThemeClass) => void
  /** Called after a setting is stored, with its normalised value (e.g. launch at startup). */
  onSettingChanged: <K extends SettingKey>(key: K, value: Settings[K]) => void
  /** Where the database lives, as shown to the user. */
  dataPath: () => string
  /** Backup, restore and exports. */
  data: DataService
  now: () => Date
  /** First-run setup finished: e.g. enable the tray's "Log a task…". */
  onOnboardingComplete: () => void
  profile: {
    /** Native open dialog; the picked image as a data URL, or null. */
    pickImage: () => Promise<string | null>
  }
}

const isoDate = z.string().refine((value) => {
  try {
    parseIsoDate(value)
    return true
  } catch {
    return false
  }
}, 'Expected a real date as YYYY-MM-DD')

const isoWeek = z.string().refine((value) => {
  try {
    weekRange(value)
    return true
  } catch {
    return false
  }
}, 'Expected an existing ISO week as YYYY-Www')

const taskId = z.number().int().positive()
const taskType = z.enum(['course', 'assignment'])
const taskName = z.string().trim().min(1).max(200)
const title = z.string().trim().max(200)
const notes = z.string().trim().max(2000)

const newTaskSchema = z.strictObject({ taskName, type: taskType, title, notes })
const taskPatchSchema = z.strictObject({
  taskName: taskName.optional(),
  type: taskType.optional(),
  title: title.optional(),
  notes: notes.optional(),
  date: isoDate.optional()
})
const onboardingSchema = z.strictObject({ username: usernameSchema, avatar: avatarSchema })

/** Only onboarding:complete marks setup as done. */
const isRendererSettable = (key: unknown) => isSettingKey(key) && key !== 'onboarding.completedAt'

const dateRange = z
  .tuple([isoDate, isoDate])
  .refine(([from, to]) => from <= to, 'The range must not end before it starts')

/** Parses one channel's arguments, turning schema errors into a readable message. */
function parseArgs<S extends z.ZodType>(channel: Channel, schema: S, args: unknown): z.output<S> {
  const result = schema.safeParse(args)
  if (!result.success) {
    throw new Error(`Invalid input for ${channel}: ${z.prettifyError(result.error)}`)
  }
  return result.data
}

export function registerIpc(ipc: IpcRegistrar, deps: IpcDeps): void {
  const tasks = () => deps.tasks
  const settings = () => deps.settings
  /** Registers a handler whose argument list is validated as a tuple. */
  const handle = <S extends z.ZodType<unknown[]>>(
    channel: Channel,
    schema: S,
    run: (...args: z.output<S>) => unknown
  ) => {
    ipc.handle(channel, (_event, ...args: unknown[]) => run(...parseArgs(channel, schema, args)))
  }

  handle(CHANNELS.tasksCreate, z.tuple([newTaskSchema]), (input) => tasks().create(input))
  handle(CHANNELS.tasksUpdate, z.tuple([taskId, taskPatchSchema]), (id, patch) => tasks().update(id, patch))
  handle(CHANNELS.tasksRemove, z.tuple([taskId]), (id) => tasks().remove(id))
  handle(CHANNELS.tasksRestore, z.tuple([taskId]), (id) => tasks().restore(id))
  handle(CHANNELS.tasksByDate, z.tuple([isoDate]), (date) => tasks().byDate(date))
  handle(CHANNELS.tasksByRange, dateRange, (from, to) => tasks().byRange(from, to))
  handle(CHANNELS.tasksCountsByDate, dateRange, (from, to) => tasks().countsByDate(from, to))
  handle(
    CHANNELS.tasksTitleSuggestions,
    z.tuple([z.string().max(200), taskType.optional()]),
    (prefix, type) => tasks().titleSuggestions(prefix, type)
  )
  handle(CHANNELS.settingsGetAll, z.tuple([]), () => settings().getAll())
  handle(
    CHANNELS.settingsSet,
    z
      .tuple([z.string(), z.unknown()])
      .refine(([key]) => isRendererSettable(key), 'Unknown setting')
      .refine(([key, value]) => isSettingKey(key) && settingSchemas[key].safeParse(value).success, 'Invalid value'),
    (key, value) => {
      const stored = settings().set(key as SettingKey, value as never)
      deps.onSettingChanged(key as SettingKey, stored)
      return stored
    }
  )
  handle(CHANNELS.systemSetTitleBarTheme, z.tuple([z.enum(THEME_CLASSES)]), (themeClass) =>
    deps.applyWindowTheme(themeClass)
  )
  handle(CHANNELS.systemDataPath, z.tuple([]), () => deps.dataPath())
  handle(CHANNELS.dataBackup, z.tuple([]), () => deps.data.backup())
  handle(CHANNELS.dataRestore, z.tuple([]), () => deps.data.restore())
  handle(CHANNELS.dataExportWeekXlsx, z.tuple([isoWeek]), (week) => deps.data.exportWeekXlsx(week))
  handle(CHANNELS.dataExportWeekPdf, z.tuple([isoWeek]), (week) => deps.data.exportWeekPdf(week))
  handle(CHANNELS.dataExportAllXlsx, z.tuple([]), () => deps.data.exportAllXlsx())
  handle(CHANNELS.onboardingStatus, z.tuple([]), () => {
    return { needed: needsOnboarding(settings().getAll()) }
  })
  handle(CHANNELS.onboardingComplete, z.tuple([onboardingSchema]), ({ username, avatar }) => {
    settings().setMany({
      'profile.username': username,
      'profile.avatar': avatar,
      'onboarding.completedAt': deps.now().toISOString()
    })
    deps.onOnboardingComplete()
  })
  handle(CHANNELS.profilePickImage, z.tuple([]), () => deps.profile.pickImage())
  handle(CHANNELS.dataShowInFolder, z.tuple([z.string().min(1).max(32767)]), (path) => deps.data.showInFolder(path))
}
