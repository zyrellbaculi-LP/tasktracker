/** The system tray icon and its menu (PLAN 7.6). A click on the icon opens the window. */
import { join } from 'node:path'
import { Menu, Tray, nativeImage } from 'electron'
import { trayMenuTemplate, type TrayActions } from './lifecycle'

export interface AppTray {
  /** Enables "Log a task…" once first-run setup is done (Phase 11). */
  setCanLogTask(canLogTask: boolean): void
  destroy(): void
}

export function createTray(resourcesDir: string, actions: TrayActions, canLogTask: boolean): AppTray {
  // tray@2x.png beside it is picked up automatically on high-DPI screens.
  const tray = new Tray(nativeImage.createFromPath(join(resourcesDir, 'tray.png')))
  const setMenu = (enabled: boolean) => tray.setContextMenu(Menu.buildFromTemplate(trayMenuTemplate(actions, { canLogTask: enabled })))
  tray.setToolTip('TaskTracker')
  setMenu(canLogTask)
  tray.on('click', () => actions.open())
  return {
    setCanLogTask: setMenu,
    destroy: () => tray.destroy()
  }
}
