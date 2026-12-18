import { describe, expect, it, vi } from 'vitest'
import { closeAction, HIDDEN_ARG, startsHidden, trayMenuTemplate } from '../src/main/lifecycle'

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
    const items = trayMenuTemplate(actions)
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
