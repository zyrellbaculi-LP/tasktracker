/**
 * App lifecycle rules (PLAN 7.6 and 10), kept free of Electron so they're tested
 * on their own: the hidden start from the login item, what closing the window
 * does, and the tray menu.
 */
import type { MenuItemConstructorOptions } from 'electron'

/** Passed by the Windows login item: start in the tray, with no window. */
export const HIDDEN_ARG = '--hidden'

export const startsHidden = (argv: readonly string[]): boolean => argv.includes(HIDDEN_ARG)

/** A hidden start stays in the tray, except when first-run setup still needs the window. */
export const showOnLaunch = ({ hidden, onboardingNeeded }: { hidden: boolean; onboardingNeeded: boolean }): boolean =>
  !hidden || onboardingNeeded

/** Closing the window hides it to the tray, unless the setting is off or the app is quitting. */
export function closeAction({ minimiseToTray, quitting }: { minimiseToTray: boolean; quitting: boolean }): 'hide' | 'close' {
  return minimiseToTray && !quitting ? 'hide' : 'close'
}

export interface TrayActions {
  open(): void
  newTask(): void
  quit(): void
}

/** `canLogTask` is false during first-run setup, when there's no Today screen yet. */
export function trayMenuTemplate(actions: TrayActions, { canLogTask }: { canLogTask: boolean }): MenuItemConstructorOptions[] {
  return [
    { label: 'Open TaskTracker', click: () => actions.open() },
    { label: 'Log a task…', enabled: canLogTask, click: () => actions.newTask() },
    { type: 'separator' },
    { label: 'Quit', click: () => actions.quit() }
  ]
}

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Where to put a window of `size` centred in `work`, on whole physical pixels.
 * At fractional scaling (e.g. 125%) a frameless window placed between pixels is
 * rounded one pixel larger, so 1280×800 would open at 1281×802.
 */
export function alignedCenter(work: Rect, size: { width: number; height: number }, scale: number): { x: number; y: number } {
  const align = (start: number, room: number, length: number) => {
    const centre = start + Math.max(0, Math.floor((room - length) / 2))
    for (let offset = 0; offset <= 8; offset++) {
      for (const candidate of [centre - offset, centre + offset]) {
        if (candidate >= start && Number.isInteger(Math.round(candidate * scale * 1e6) / 1e6)) return candidate
      }
    }
    return centre
  }
  return { x: align(work.x, work.width, size.width), y: align(work.y, work.height, size.height) }
}
