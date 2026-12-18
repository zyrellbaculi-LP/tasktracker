/** The system tray icon and its menu (PLAN 7.6). A click on the icon opens the window. */
import { join } from 'node:path'
import { Menu, Tray, nativeImage } from 'electron'
import { trayMenuTemplate, type TrayActions } from './lifecycle'

export function createTray(resourcesDir: string, actions: TrayActions): Tray {
  // tray@2x.png beside it is picked up automatically on high-DPI screens.
  const tray = new Tray(nativeImage.createFromPath(join(resourcesDir, 'tray.png')))
  tray.setToolTip('TaskTracker')
  tray.setContextMenu(Menu.buildFromTemplate(trayMenuTemplate(actions)))
  tray.on('click', () => actions.open())
  return tray
}
