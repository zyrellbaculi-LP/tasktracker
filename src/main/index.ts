import { join } from 'node:path'
import type Database from 'better-sqlite3'
import { app, BrowserWindow, dialog, ipcMain, session } from 'electron'
import { openDatabase } from './db'
import { registerIpc } from './ipc'
import { createSettingsRepo } from './repo/settings'
import { createTaskRepo } from './repo/tasks'

/** Indigo-dark colours for the title bar overlay until the theme system (Phase 3) drives them. */
const TITLE_BAR = { color: '#0E1120', symbolColor: '#EEF0FA', height: 36 } as const

const devServerUrl = process.env['ELECTRON_RENDERER_URL']

let db: Database.Database | undefined

/** Opens %APPDATA%\TaskTracker\tasktracker.db, purges old soft-deletes and wires up IPC. */
function startDataLayer(): void {
  db = openDatabase(join(app.getPath('userData'), 'tasktracker.db'))
  const tasks = createTaskRepo(db)
  tasks.purgeDeleted()
  registerIpc(ipcMain, { tasks, settings: createSettingsRepo(db) })
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    title: 'TaskTracker',
    backgroundColor: TITLE_BAR.color,
    // Hidden title bar + native overlay buttons keeps Windows 11 Snap Layouts (PLAN section 7).
    titleBarStyle: 'hidden',
    titleBarOverlay: TITLE_BAR,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: true
    }
  })

  win.once('ready-to-show', () => win.show())

  if (devServerUrl) {
    void win.loadURL(devServerUrl)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}

/** Lock down every web contents: no new windows, no navigation away, no webviews. */
function hardenWebContents(): void {
  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))

    contents.on('will-navigate', (event, url) => {
      const allowed = devServerUrl !== undefined && url.startsWith(devServerUrl)
      if (!allowed) event.preventDefault()
    })

    contents.on('will-attach-webview', (event) => event.preventDefault())
  })

  // The app never needs camera, mic, notifications, etc.
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
  session.defaultSession.setPermissionCheckHandler(() => false)
}


app.setAppUserModelId('com.brainwavebpo.tasktracker')

void app.whenReady().then(() => {
  hardenWebContents()
  try {
    startDataLayer()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    dialog.showErrorBox('TaskTracker could not open its data', message)
    app.quit()
    return
  }
  createMainWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('will-quit', () => {
  db?.close()
  db = undefined
})

app.on('window-all-closed', () => {
  // Phase 9 adds minimise-to-tray; until then closing the window quits.
  app.quit()
})
