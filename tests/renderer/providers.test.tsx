// @vitest-environment jsdom
import { act, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SettingsProvider, useSettings } from '@renderer/hooks/useSettings'
import { ThemeProvider, useTheme } from '@renderer/theme/ThemeProvider'
import { useMotionPreference } from '@renderer/hooks/useMotionPreference'
import type { Settings } from '@shared/types'
import { installFakeApi } from './fakeApi'
import { setReducedMotion, setSystemDark } from './matchMedia'

const html = () => document.documentElement

/** Renders the real providers with a probe that exposes their values to the test. */
function renderProviders(initial: Partial<Settings> = {}) {
  const api = installFakeApi(initial)
  const handles: { theme?: ReturnType<typeof useTheme>; settings?: ReturnType<typeof useSettings> } = {}
  function Probe() {
    handles.theme = useTheme()
    handles.settings = useSettings()
    const reduced = useMotionPreference()
    return (
      <p>
        ready {handles.theme.themeClass} reduced:{String(reduced)}
      </p>
    )
  }
  render(
    <SettingsProvider>
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    </SettingsProvider>
  )
  return { api, handles }
}

describe('SettingsProvider', () => {
  it('renders children only once the saved settings have loaded', async () => {
    const { handles } = renderProviders({ 'profile.username': 'Zyzy' })
    expect(await screen.findByText(/ready/)).toBeInTheDocument()
    expect(handles.settings?.settings['profile.username']).toBe('Zyzy')
  })

  it('update() changes the value immediately and saves it', async () => {
    const { api, handles } = renderProviders()
    await screen.findByText(/ready/)
    await act(() => handles.settings!.update('profile.username', 'Zyzy'))
    expect(handles.settings?.settings['profile.username']).toBe('Zyzy')
    expect(api.stored['profile.username']).toBe('Zyzy')
  })

  it('update() rolls back and rethrows when saving fails', async () => {
    const { api, handles } = renderProviders()
    await screen.findByText(/ready/)
    api.failNextSet = true
    await act(async () => {
      await expect(handles.settings!.update('theme.palette', 'kyoto')).rejects.toThrow(/invalid/i)
    })
    expect(handles.settings?.settings['theme.palette']).toBe('indigo')
  })
})

describe('ThemeProvider', () => {
  it('puts exactly one theme class on <html> from the saved settings', async () => {
    renderProviders({ 'theme.palette': 'kyoto', 'theme.mode': 'light' })
    await screen.findByText(/ready/)
    expect(html().className).toBe('kyoto-l')
  })

  it('follows Windows live when the mode is Match Windows', async () => {
    setSystemDark(true)
    renderProviders({ 'theme.palette': 'kyoto', 'theme.mode': 'system' })
    await screen.findByText(/ready/)
    expect(html().className).toBe('kyoto-d')

    act(() => setSystemDark(false))
    expect(html().className).toBe('kyoto-l')

    act(() => setSystemDark(true))
    expect(html().className).toBe('kyoto-d')
  })

  it('ignores Windows when the mode is explicit', async () => {
    renderProviders({ 'theme.mode': 'dark' })
    await screen.findByText(/ready/)
    act(() => setSystemDark(false))
    expect(html().className).toBe('indigo-d')
  })

  it('tells the main process each theme so the title bar matches', async () => {
    const { api, handles } = renderProviders()
    await screen.findByText(/ready/)
    await act(() => handles.theme!.setPalette('synth'))
    await waitFor(() => expect(api.titleBarThemes.at(-1)).toBe('synth'))
    expect(api.titleBarThemes[0]).toBe('indigo-d')
  })

  it('remembers the theme class for the next launch, to avoid a flash', async () => {
    const { handles } = renderProviders()
    await screen.findByText(/ready/)
    await act(() => handles.theme!.setMode('light'))
    expect(localStorage.getItem('tasktracker.themeClass')).toBe('indigo-l')
  })

  it('setPalette and setMode apply and save', async () => {
    const { api, handles } = renderProviders()
    await screen.findByText(/ready/)
    await act(() => handles.theme!.setPalette('kyoto'))
    await act(() => handles.theme!.setMode('light'))
    expect(html().className).toBe('kyoto-l')
    expect(api.stored).toMatchObject({ 'theme.palette': 'kyoto', 'theme.mode': 'light' })
  })

  it('toggle() under Match Windows saves the opposite of what is showing', async () => {
    setSystemDark(true)
    const { api, handles } = renderProviders({ 'theme.mode': 'system' })
    await screen.findByText(/ready/)
    await act(() => handles.theme!.toggle())
    expect(api.stored['theme.mode']).toBe('light')
    expect(html().className).toBe('indigo-l')
  })

  it('toggle() does nothing for Synthwave', async () => {
    const { api, handles } = renderProviders({ 'theme.palette': 'synth' })
    await screen.findByText(/ready/)
    await act(() => handles.theme!.toggle())
    expect(api.stored['theme.mode']).toBe('dark')
    expect(html().className).toBe('synth')
  })
})

describe('useMotionPreference', () => {
  it('is not reduced by default', async () => {
    renderProviders()
    expect(await screen.findByText(/reduced:false/)).toBeInTheDocument()
  })

  it('is reduced when Windows animations are off, live', async () => {
    renderProviders()
    await screen.findByText(/reduced:false/)
    act(() => setReducedMotion(true))
    expect(screen.getByText(/reduced:true/)).toBeInTheDocument()
  })

  it('is reduced when the Animations setting is off', async () => {
    renderProviders({ 'behaviour.animations': false })
    expect(await screen.findByText(/reduced:true/)).toBeInTheDocument()
  })
})
