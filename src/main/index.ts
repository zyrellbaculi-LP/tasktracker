import { readFile, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, screen, session, shell } from 'electron'
import { EVENTS } from '@shared/ipc'
import { needsOnboarding } from '@shared/profile'
import { THEME_CHROME, resolveThemeClass, type ThemeClass } from '@shared/theme'
import { createDataService, type DataServiceDeps } from './data'
import { registerIpc } from './ipc'
import { alignedCenter, closeAction, HIDDEN_ARG, showOnLaunch, startsHidden } from './lifecycle'
import { displayDataPath } from './paths'
import { DataStore, isDamagedDatabase, moveAside } from './store'
import { testOverrides } from './testHooks'
import { IMAGE_EXTENSIONS, pickImage } from './pickImage'
import { createTray, type AppTray } from './tray'

const TITLE_BAR_HEIGHT = 36
/** PLAN 7: the window opens at 1280×800. */
const WINDOW_SIZE = { width: 1280, height: 800 }

// Development only: the installed app never loads a page from elsewhere.
const devServerUrl = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL']
/** Phase 10 e2e hooks; always empty in the installed app. */
const overrides = testOverrides(process.env, app.isPackaged)

let store: DataStore | undefined
let tray: AppTray | undefined
/** Set once the app is really quitting, so closing the window no longer hides it. */
let quitting = false
/** Started by the Windows login item: stay in the tray until opened. */
const hiddenStart = startsHidden(process.argv)

/** Icons: beside the app when installed, in ./resources during development. */
const resourcesDir = () => (app.isPackaged ? process.resourcesPath : join(app.getAppPath(), 'resources'))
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
  app.setLoginItemSettings({ openAtLogin, args: [HIDDEN_ARG] })
}

/**
 * Prints a report page to an A4 PDF in a hidden window that runs no scripts. The
 * page's own CSP also blocks every load.
 */
async function renderPdf(html: string): Promise<Uint8Array> {
  const win = new BrowserWindow({
    show: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false, spellcheck: false }
  })
  try {
    await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
    return await win.webContents.printToPDF({ pageSize: 'A4', printBackground: true, preferCSSPageSize: true })
  } finally {
    win.destroy()
  }
}

const parent = () => (mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined)
/** Shows a native dialog over the main window when there is one. */
const withParent = <T>(show: (win: BrowserWindow) => Promise<T>, alone: () => Promise<T>) => {
  const win = parent()
  return win ? show(win) : alone()
}

/** True while first-run setup hasn't been finished (Phase 11). */
const onboardingNeeded = () => (store ? needsOnboarding(store.settings.getAll()) : false)

/** "Upload photo": the native open dialog, then the file as a data URL (Phase 11). */
function pickProfileImage(): Promise<string | null> {
  return pickImage({
    async showOpen() {
      const options = {
        title: 'Choose a profile picture',
        defaultPath: app.getPath('pictures'),
        filters: [{ name: 'Images', extensions: [...IMAGE_EXTENSIONS] }],
        properties: ['openFile' as const]
      }
      const result = await withParent((win) => dialog.showOpenDialog(win, options), () => dialog.showOpenDialog(options))
      return result.canceled ? null : (result.filePaths[0] ?? null)
    },
    fileSize: async (path) => (await stat(path)).size,
    readFile: (path) => readFile(path),
    async warn(message) {
      const options = { type: 'warning' as const, title: 'Profile picture', message, buttons: ['OK'], noLink: true }
      await withParent((win) => dialog.showMessageBox(win, options), () => dialog.showMessageBox(options))
    }
  })
}

/** The data tools' native dialogs, parented to the main window. */
function dataServiceDeps(dataStore: DataStore): DataServiceDeps {
  return {
    store: dataStore,
    now: () => new Date(),
    async pickSavePath(defaultName, filter) {
      if (overrides.exportDir) return join(overrides.exportDir, defaultName)
      const options = { defaultPath: join(app.getPath('documents'), defaultName), filters: [filter] }
      const result = await withParent((win) => dialog.showSaveDialog(win, options), () => dialog.showSaveDialog(options))
      return result.canceled || !result.filePath ? null : result.filePath
    },
    async pickOpenPath() {
      const options = {
        title: 'Restore from backup',
        defaultPath: app.getPath('documents'),
        filters: [{ name: 'TaskTracker backup', extensions: ['db'] }],
        properties: ['openFile' as const]
      }
      const result = await withParent((win) => dialog.showOpenDialog(win, options), () => dialog.showOpenDialog(options))
      return result.canceled ? null : (result.filePaths[0] ?? null)
    },
    async confirmRestore({ file, taskCount }) {
      const options = {
        type: 'warning' as const,
        title: 'Restore from backup',
        message: `Replace all your tasks and settings with this backup?`,
        detail: `${basename(file)} holds ${taskCount} ${taskCount === 1 ? 'task' : 'tasks'}. A copy of your current data is kept in the backups folder first.`,
        buttons: ['Restore', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
        noLink: true
      }
      const { response } = await withParent((win) => dialog.showMessageBox(win, options), () => dialog.showMessageBox(options))
      return response === 0
    },
    renderPdf,
    afterRestore: () => {
      // The restored settings decide the Windows startup entry, as they do at launch.
      applyLaunchAtStartup(dataStore.settings.getAll()['behaviour.launchAtStartup'])
      tray?.setCanLogTask(!onboardingNeeded())
      parent()?.webContents.reload()
    },
    reveal: (path) => shell.showItemInFolder(path)
  }
}

/** Opens %APPDATA%\TaskTracker\tasktracker.db, purges old soft-deletes and wires up IPC. */
function startDataLayer(): void {
  const dbFile = dataFile()
  const dataStore = new DataStore(dbFile)
  store = dataStore
  dataStore.tasks.purgeDeleted()
  const saved = dataStore.settings.getAll()
  startupTheme = resolveThemeClass(saved['theme.palette'], saved['theme.mode'], nativeTheme.shouldUseDarkColors)
  // Windows keeps the startup entry; make it match the saved setting.
  applyLaunchAtStartup(saved['behaviour.launchAtStartup'])
  registerIpc(ipcMain, {
    // A restore reopens the database, so always hand out the current repositories.
    get tasks() {
      return dataStore.tasks
    },
    get settings() {
      return dataStore.settings
    },
    applyWindowTheme,
    onSettingChanged: (key, value) => {
      if (key === 'behaviour.launchAtStartup') applyLaunchAtStartup(value === true)
    },
    dataPath: () => displayDataPath(dbFile, app.getPath('appData')),
    data: createDataService(dataServiceDeps(dataStore)),
    now: () => new Date(),
    onOnboardingComplete: () => tray?.setCanLogTask(true),
    profile: { pickImage: pickProfileImage }
  })
}

const dataFile = () => join(app.getPath('userData'), 'tasktracker.db')

/**
 * Starts the data layer. A damaged data file is not a dead end: the user can move it
 * aside (nothing is deleted) and start fresh, then restore a backup from Account.
 */
function openData(): boolean {
  try {
    startDataLayer()
    return true
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (!isDamagedDatabase(error)) {
      dialog.showErrorBox('TaskTracker could not open its data', message)
      return false
    }
    const choice = dialog.showMessageBoxSync({
      type: 'warning',
      title: 'TaskTracker could not open its data',
      message: 'Your TaskTracker data file is damaged.',
      detail:
        'Start fresh keeps the damaged file beside the new one, renamed with today’s date. ' +
        'You can then bring your tasks back from a backup in Account → Restore from backup.',
      buttons: ['Start fresh', 'Quit'],
      defaultId: 0,
      cancelId: 1,
      noLink: true
    })
    if (choice !== 0) return false
    try {
      moveAside(dataFile(), new Date())
      startDataLayer()
      return true
    } catch (retryError) {
      dialog.showErrorBox('TaskTracker could not open its data', retryError instanceof Error ? retryError.message : String(retryError))
      return false
    }
  }
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    ...WINDOW_SIZE,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    title: 'TaskTracker',
    icon: join(resourcesDir(), 'icon.ico'),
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

  // Centre on whole pixels, so fractional display scaling doesn't round the size up.
  const { workArea, scaleFactor } = screen.getPrimaryDisplay()
  win.setBounds({ ...alignedCenter(workArea, WINDOW_SIZE, scaleFactor), ...WINDOW_SIZE })

  mainWindow = win
  win.once('ready-to-show', () => {
    if (showOnLaunch({ hidden: hiddenStart, onboardingNeeded: onboardingNeeded() })) win.show()
  })
  // Closing hides to the tray when "Minimise to tray on close" is on (PLAN 7.6).
  win.on('close', (event) => {
    const minimiseToTray = store?.settings.getAll()['behaviour.minimiseToTray'] ?? false
    if (closeAction({ minimiseToTray, quitting }) === 'hide') {
      event.preventDefault()
      win.hide()
    }
  })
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

/** Brings the window back from the tray, the taskbar or behind other windows. */
function showWindow(): BrowserWindow {
  const win = mainWindow && !mainWindow.isDestroyed() ? mainWindow : createMainWindow()
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
  return win
}

/** The tray's "Log a task…": open the window on Today with Task Name focused. */
function newTask(): void {
  const { webContents } = showWindow()
  if (webContents.isLoading()) webContents.once('did-finish-load', () => webContents.send(EVENTS.newTask))
  else webContents.send(EVENTS.newTask)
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
// Before the lock below, which lives in the userData folder: a test run is its own instance.
if (overrides.userDataDir) app.setPath('userData', overrides.userDataDir)

// One TaskTracker at a time: a second launch brings the first one forward (PLAN 7.6).
const primary = app.requestSingleInstanceLock()
if (!primary) app.quit()
app.on('second-instance', () => showWindow())
app.on('before-quit', () => {
  quitting = true
})

if (primary) void app.whenReady().then(() => {
  // No default menu: its Ctrl+R (reload, losing a draft), zoom and DevTools keys must not ship.
  Menu.setApplicationMenu(null)
  hardenWebContents()
  if (!openData()) {
    app.quit()
    return
  }
  createMainWindow()
  tray = createTray(
    resourcesDir(),
    {
      open: () => void showWindow(),
      newTask,
      quit: () => app.quit()
    },
    !onboardingNeeded()
  )

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('will-quit', () => {
  tray?.destroy()
  tray = undefined
  store?.close()
  store = undefined
})

app.on('window-all-closed', () => {
  // Only reached when the window really closed (minimise to tray off, or quitting).
  app.quit()
})
