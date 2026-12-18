/** IPC channel names, shared by the main process and the preload so they can't drift. */
export const CHANNELS = {
  tasksCreate: 'tasks:create',
  tasksUpdate: 'tasks:update',
  tasksRemove: 'tasks:remove',
  tasksRestore: 'tasks:restore',
  tasksByDate: 'tasks:byDate',
  tasksByRange: 'tasks:byRange',
  tasksCountsByDate: 'tasks:countsByDate',
  tasksTitleSuggestions: 'tasks:titleSuggestions',
  settingsGetAll: 'settings:getAll',
  settingsSet: 'settings:set',
  systemSetTitleBarTheme: 'system:setTitleBarTheme',
  systemDataPath: 'system:dataPath',
  dataBackup: 'data:backup',
  dataRestore: 'data:restore',
  dataExportWeekXlsx: 'data:exportWeekXlsx',
  dataExportWeekPdf: 'data:exportWeekPdf',
  dataExportAllXlsx: 'data:exportAllXlsx',
  dataShowInFolder: 'data:showInFolder',
  onboardingStatus: 'onboarding:status',
  onboardingComplete: 'onboarding:complete',
  profilePickImage: 'profile:pickImage'
} as const

export type Channel = (typeof CHANNELS)[keyof typeof CHANNELS]

/** Messages the main process sends to the window (no reply). */
export const EVENTS = {
  /** The tray's "Log a task…": go to Today and focus Task Name. */
  newTask: 'app:newTask'
} as const
