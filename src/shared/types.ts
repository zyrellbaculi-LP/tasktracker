/**
 * Types shared by the main process, the preload and the renderer (PLAN sections 5 and 6).
 */
import type { Avatar } from './profile'

export interface OnboardingInput {
  username: string
  avatar: Avatar
}
import type { ThemeClass } from './theme'

export type TaskType = 'course' | 'assignment'

export interface Task {
  id: number
  taskName: string
  type: TaskType
  title: string
  notes: string
  /** Local date 'YYYY-MM-DD'. */
  date: string
  /** Local time 'HH:mm'. */
  time: string
  /** ISO week 'YYYY-Www'. */
  weekKey: string
  /** ISO timestamp (UTC). */
  createdAt: string
  updatedAt: string
}

/** What the Today form sends. Date and time are stamped by the main process. */
export interface NewTaskInput {
  taskName: string
  type: TaskType
  title: string
  notes: string
}

/** What the edit dialog can change; `date` moves the task to another day. */
export interface TaskPatch {
  taskName?: string
  type?: TaskType
  title?: string
  notes?: string
  date?: string
}

export interface TypeCounts {
  course: number
  assignment: number
}

export type Palette = 'indigo' | 'kyoto' | 'synth'
export type ThemeMode = 'light' | 'dark' | 'system'

/** Settings keys and their value types (PLAN section 5). */
export interface Settings {
  /** Empty until onboarding saves one. */
  'profile.username': string
  /** An animal, a 256x256 PNG photo, or null for the initial. */
  'profile.avatar': Avatar
  /** ISO timestamp of when first-run setup finished; null until then. */
  'onboarding.completedAt': string | null
  'theme.palette': Palette
  /** Ignored when the palette is synth. */
  'theme.mode': ThemeMode
  'behaviour.animations': boolean
  'behaviour.launchAtStartup': boolean
  'behaviour.minimiseToTray': boolean
}

export type SettingKey = keyof Settings

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  'profile.username': '',
  'profile.avatar': null,
  'onboarding.completedAt': null,
  'theme.palette': 'indigo',
  'theme.mode': 'dark',
  'behaviour.animations': true,
  'behaviour.launchAtStartup': false,
  'behaviour.minimiseToTray': true
})

/**
 * The API the preload exposes as `window.api` (PLAN section 6). Every call goes
 * through IPC and is validated in the main process. Windows' light/dark and reduce-motion settings are read in the
 * renderer through matchMedia, which Chromium keeps in step with Windows.
 */
export interface Api {
  tasks: {
    create(input: NewTaskInput): Promise<Task>
    update(id: number, patch: TaskPatch): Promise<Task>
    /** Soft delete. */
    remove(id: number): Promise<void>
    /** Undo a soft delete. */
    restore(id: number): Promise<Task>
    /** Ordered by time, then id. */
    byDate(date: string): Promise<Task[]>
    byRange(from: string, to: string): Promise<Task[]>
    countsByDate(from: string, to: string): Promise<Record<string, TypeCounts>>
    /** Distinct, same type first, then most recent first, max 8. */
    titleSuggestions(prefix: string, type?: TaskType): Promise<string[]>
  }
  settings: {
    getAll(): Promise<Settings>
    /** Resolves with the stored (normalised) value. */
    set<K extends SettingKey>(key: K, value: Settings[K]): Promise<Settings[K]>
  }
  system: {
    /** Recolours the window background and native title bar buttons for a theme. */
    setTitleBarTheme(themeClass: ThemeClass): Promise<void>
    /** Where the database is saved, with the AppData folder shown as %AppData%. */
    dataPath(): Promise<string>
  }
  /** First-run setup (Phase 11). */
  onboarding: {
    status(): Promise<{ needed: boolean }>
    /** Validates, then saves the profile and marks setup done in one transaction. */
    complete(input: OnboardingInput): Promise<void>
  }
  profile: {
    /** Native open dialog (PNG, JPG or WebP up to 10 MB); the file as a data URL, or null. */
    pickImage(): Promise<string | null>
  }
  /** Messages from the main process. */
  app: {
    /** The tray's "Log a task…". Returns a function that stops listening. */
    onNewTask(listener: () => void): () => void
  }
  /** Each opens a native dialog; null (or false) means the user cancelled. */
  data: {
    /** Resolves with where the backup was saved. */
    backup(): Promise<string | null>
    /** Asks first; the window reloads after a restore. */
    restore(): Promise<boolean>
    exportWeekXlsx(weekKey: string): Promise<string | null>
    exportWeekPdf(weekKey: string): Promise<string | null>
    exportAllXlsx(): Promise<string | null>
    /** Shows a file the data tools just wrote in Explorer. */
    showInFolder(path: string): Promise<boolean>
  }
}
