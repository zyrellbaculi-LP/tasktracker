/**
 * App lifecycle rules (PLAN 7.6 and 10), kept free of Electron so they're tested
 * on their own: the hidden start from the login item, what closing the window
 * does, and the tray menu.
 */
import type { MenuItemConstructorOptions } from 'electron'

/** Passed by the Windows login item: start in the tray, with no window. */
export const HIDDEN_ARG = '--hidden'

export const startsHidden = (argv: readonly string[]): boolean => argv.includes(HIDDEN_ARG)

/** Closing the window hides it to the tray, unless the setting is off or the app is quitting. */
export function closeAction({ minimiseToTray, quitting }: { minimiseToTray: boolean; quitting: boolean }): 'hide' | 'close' {
  return minimiseToTray && !quitting ? 'hide' : 'close'
}

export interface TrayActions {
  open(): void
  newTask(): void
  quit(): void
}

export function trayMenuTemplate(actions: TrayActions): MenuItemConstructorOptions[] {
  return [
    { label: 'Open TaskTracker', click: () => actions.open() },
    { label: 'Log a task…', click: () => actions.newTask() },
    { type: 'separator' },
    { label: 'Quit', click: () => actions.quit() }
  ]
}
