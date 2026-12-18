import { contextBridge, ipcRenderer } from 'electron'
import { CHANNELS, EVENTS } from '@shared/ipc'
import type { Api } from '@shared/types'

// Sandboxed preload: only `electron` can be required at runtime (PLAN section 3).
// This file only forwards calls; the main process validates every argument.
const api: Api = {
  tasks: {
    create: (input) => ipcRenderer.invoke(CHANNELS.tasksCreate, input),
    update: (id, patch) => ipcRenderer.invoke(CHANNELS.tasksUpdate, id, patch),
    remove: (id) => ipcRenderer.invoke(CHANNELS.tasksRemove, id),
    restore: (id) => ipcRenderer.invoke(CHANNELS.tasksRestore, id),
    byDate: (date) => ipcRenderer.invoke(CHANNELS.tasksByDate, date),
    byRange: (from, to) => ipcRenderer.invoke(CHANNELS.tasksByRange, from, to),
    countsByDate: (from, to) => ipcRenderer.invoke(CHANNELS.tasksCountsByDate, from, to),
    titleSuggestions: (prefix, type) =>
      type === undefined
        ? ipcRenderer.invoke(CHANNELS.tasksTitleSuggestions, prefix)
        : ipcRenderer.invoke(CHANNELS.tasksTitleSuggestions, prefix, type)
  },
  settings: {
    getAll: () => ipcRenderer.invoke(CHANNELS.settingsGetAll),
    set: (key, value) => ipcRenderer.invoke(CHANNELS.settingsSet, key, value)
  },
  system: {
    setTitleBarTheme: (themeClass) => ipcRenderer.invoke(CHANNELS.systemSetTitleBarTheme, themeClass),
    dataPath: () => ipcRenderer.invoke(CHANNELS.systemDataPath)
  },
  onboarding: {
    status: () => ipcRenderer.invoke(CHANNELS.onboardingStatus),
    complete: (input) => ipcRenderer.invoke(CHANNELS.onboardingComplete, input)
  },
  profile: {
    pickImage: () => ipcRenderer.invoke(CHANNELS.profilePickImage)
  },
  app: {
    onNewTask: (listener) => {
      // Only the bare callback crosses over: the renderer never sees the IPC event.
      const handler = () => listener()
      ipcRenderer.on(EVENTS.newTask, handler)
      return () => {
        ipcRenderer.removeListener(EVENTS.newTask, handler)
      }
    }
  },
  data: {
    backup: () => ipcRenderer.invoke(CHANNELS.dataBackup),
    restore: () => ipcRenderer.invoke(CHANNELS.dataRestore),
    exportWeekXlsx: (weekKey) => ipcRenderer.invoke(CHANNELS.dataExportWeekXlsx, weekKey),
    exportWeekPdf: (weekKey) => ipcRenderer.invoke(CHANNELS.dataExportWeekPdf, weekKey),
    exportAllXlsx: () => ipcRenderer.invoke(CHANNELS.dataExportAllXlsx),
    showInFolder: (path) => ipcRenderer.invoke(CHANNELS.dataShowInFolder, path)
  }
}

contextBridge.exposeInMainWorld('api', api)
