import { join } from 'node:path'
import type Database from 'better-sqlite3'
import { app, BrowserWindow, dialog, ipcMain, nativeTheme, session } from 'electron'
import { THEME_CHROME, resolveThemeClass, type ThemeClass } from '@shared/theme'
import { openDatabase } from './db'
import { registerIpc } from './ipc'
import { displayDataPath } from './paths'
import { createSettingsRepo } from './repo/settings'
import { createTaskRepo } from './repo/tasks'

const TITLE_BAR_HEIGHT = 36

const devServerUrl = process.env['ELECTRON_RENDERER_URL']

let db: Database.Database | undefined
let mainWindow: BrowserWindow | undefined
/** The theme the window opens in; read from settings so a light theme doesn't flash dark. */
let startupTheme: ThemeClass = 'indigo-d'

const overlayFor = (themeClass: ThemeClass) => ({
  color: THEME_CHROME[themeClass].bg,
  symbolColor: THEME_CHROME[themeClass].tx,
  height: TITLE_BAR_HEIGHT
})

/** Recolours the window background and the native title bar buttons (PLAN 7). */
function applyWindowTheme(themeClass: ThemeClass): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  mainWindow.setBackgroundColor(THEME_CHROME[themeClass].bg)
  mainWindow.setTitleBarOverlay(overlayFor(themeClass))
}

/**
 * Launch at Windows startup (PLAN 10): only for the installed app. In development it
 * would register electron.exe. `--hidden` starts it in the tray (Phase 9).
 */
function applyLaunchAtStartup(openAtLogin: boolean): void {
  if (!app.isPackaged) return
  app.setLoginItemSettings({ openAtLogin, args: ['--hidden'] })
}

/** Opens %APPDATA%\TaskTracker\tasktracker.db, purges old soft-deletes and wires up IPC. */
function startDataLayer(): void {
  const dbFile = join(app.getPath('userData'), 'tasktracker.db')
  db = openDatabase(dbFile)
  const tasks = createTaskRepo(db)
  tasks.purgeDeleted()
  const settings = createSettingsRepo(db)
  const saved = settings.getAll()
  startupTheme = resolveThemeClass(saved['theme.palette'], saved['theme.mode'], nativeTheme.shouldUseDarkColors)
  // Windows keeps the startup entry; make it match the saved setting.
  applyLaunchAtStartup(saved['behaviour.launchAtStartup'])
  registerIpc(ipcMain, {
    tasks,
    settings,
    applyWindowTheme,
    onSettingChanged: (key, value) => {
      if (key === 'behaviour.launchAtStartup') applyLaunchAtStartup(value === true)
    },
    dataPath: () => displayDataPath(dbFile, app.getPath('appData'))
  })
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    title: 'TaskTracker',
    backgroundColor: THEME_CHROME[startupTheme].bg,
    // Hidden title bar + native overlay buttons keeps Windows 11 Snap Layouts (PLAN section 7).
    titleBarStyle: 'hidden',
    titleBarOverlay: overlayFor(startupTheme),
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

  mainWindow = win
  win.once('ready-to-show', () => win.show())
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = undefined
  })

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
