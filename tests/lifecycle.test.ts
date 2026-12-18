import { describe, expect, it, vi } from 'vitest'
import { alignedCenter, closeAction, HIDDEN_ARG, showOnLaunch, startsHidden, trayMenuTemplate } from '../src/main/lifecycle'

describe('startsHidden (PLAN 10: launch at startup)', () => {
  it('is true only when started with --hidden', () => {
    expect(HIDDEN_ARG).toBe('--hidden')
    expect(startsHidden(['C:\\TaskTracker\\TaskTracker.exe', '--hidden'])).toBe(true)
    expect(startsHidden(['C:\\TaskTracker\\TaskTracker.exe'])).toBe(false)
    expect(startsHidden(['electron.exe', '.', '--hiddenx'])).toBe(false)
  })
})

describe('closeAction (PLAN 7.6)', () => {
  it('hides to the tray when Minimise to tray is on', () => {
    expect(closeAction({ minimiseToTray: true, quitting: false })).toBe('hide')
  })

  it('closes when it is off', () => {
    expect(closeAction({ minimiseToTray: false, quitting: false })).toBe('close')
  })

  it('always closes when the app is quitting (tray Quit, shutdown)', () => {
    expect(closeAction({ minimiseToTray: true, quitting: true })).toBe('close')
  })
})

describe('trayMenuTemplate (PLAN 7.6)', () => {
  it('has Open, Log a task… and Quit, each wired to its action', () => {
    const actions = { open: vi.fn(), newTask: vi.fn(), quit: vi.fn() }
    const items = trayMenuTemplate(actions, { canLogTask: true })
    expect(items.map((item) => item.type === 'separator' ? '—' : item.label)).toEqual([
      'Open TaskTracker',
      'Log a task…',
      '—',
      'Quit'
    ])
    for (const item of items) item.click?.(undefined as never, undefined, undefined as never)
    expect(actions.open).toHaveBeenCalledOnce()
    expect(actions.newTask).toHaveBeenCalledOnce()
    expect(actions.quit).toHaveBeenCalledOnce()
  })
})

describe('alignedCenter', () => {
  const work = { x: 0, y: 0, width: 1536, height: 864 }

  it('centres the window on whole physical pixels at 125% scaling', () => {
    const { x, y } = alignedCenter(work, { width: 1280, height: 800 }, 1.25)
    expect(Number.isInteger(x * 1.25) && Number.isInteger(y * 1.25)).toBe(true)
    expect(Math.abs(x - 128)).toBeLessThanOrEqual(4)
    expect(Math.abs(y - 32)).toBeLessThanOrEqual(4)
  })

  it('is the plain centre at 100%', () => {
    expect(alignedCenter({ x: 0, y: 0, width: 1920, height: 1040 }, { width: 1280, height: 800 }, 1)).toEqual({ x: 320, y: 120 })
  })

  it('stays inside a work area smaller than the window', () => {
    expect(alignedCenter({ x: 10, y: 20, width: 1000, height: 600 }, { width: 1280, height: 800 }, 1)).toEqual({ x: 10, y: 20 })
  })
})

describe('trayMenuTemplate during onboarding (Phase 11)', () => {
  it('disables Log a task… until setup is done', () => {
    const actions = { open: vi.fn(), newTask: vi.fn(), quit: vi.fn() }
    const logTask = (canLogTask: boolean) =>
      trayMenuTemplate(actions, { canLogTask }).find((item) => item.label === 'Log a task…')
    expect(logTask(false)?.enabled).toBe(false)
    expect(logTask(true)?.enabled).toBe(true)
  })
})

describe('showOnLaunch (Phase 11)', () => {
  it('shows the window unless started hidden', () => {
    expect(showOnLaunch({ hidden: false, onboardingNeeded: false })).toBe(true)
    expect(showOnLaunch({ hidden: true, onboardingNeeded: false })).toBe(false)
  })

  it('shows it anyway when setup still needs doing', () => {
    expect(showOnLaunch({ hidden: true, onboardingNeeded: true })).toBe(true)
  })
})
