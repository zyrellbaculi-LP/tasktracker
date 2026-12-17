// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Header } from '@renderer/components/Header'
import { SettingsProvider } from '@renderer/hooks/useSettings'
import { ThemeProvider } from '@renderer/theme/ThemeProvider'
import type { Tab } from '@renderer/app/tabs'
import type { Settings } from '@shared/types'
import { installFakeApi } from './fakeApi'

async function renderHeader(initial: Partial<Settings> = {}, tab: Tab = 'today') {
  installFakeApi(initial)
  const onTabChange = vi.fn<(tab: Tab) => void>()
  render(
    <SettingsProvider>
      <ThemeProvider>
        <Header tab={tab} onTabChange={onTabChange} />
      </ThemeProvider>
    </SettingsProvider>
  )
  await screen.findByRole('banner')
  return { onTabChange, user: userEvent.setup() }
}

describe('Header', () => {
  it('shows the TaskTracker wordmark and the Brainwave tagline', async () => {
    await renderHeader()
    expect(screen.getByRole('heading', { name: 'TaskTracker' })).toBeInTheDocument()
    expect(screen.getByText('Powered by Brainwave BPO Inc.')).toBeInTheDocument()
  })

  it('shows the three tabs and marks the current one', async () => {
    await renderHeader({}, 'history')
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((t) => t.textContent)).toEqual(['Today', 'History', 'Account'])
    expect(screen.getByRole('tab', { name: 'History' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Today' })).toHaveAttribute('aria-selected', 'false')
  })

  it('asks to switch tab when a tab is clicked', async () => {
    const { onTabChange, user } = await renderHeader()
    await user.click(screen.getByRole('tab', { name: 'History' }))
    expect(onTabChange).toHaveBeenCalledWith('history')
  })

  it('theme button flips light and dark within the palette', async () => {
    const { user } = await renderHeader({ 'theme.palette': 'indigo', 'theme.mode': 'dark' })
    await user.click(screen.getByRole('button', { name: 'Switch to light theme' }))
    expect(document.documentElement.className).toBe('indigo-l')
    await user.click(screen.getByRole('button', { name: 'Switch to dark theme' }))
    expect(document.documentElement.className).toBe('indigo-d')
  })

  it('theme button is disabled for Synthwave', async () => {
    await renderHeader({ 'theme.palette': 'synth' })
    expect(screen.getByRole('button', { name: /synthwave is dark only/i })).toBeDisabled()
  })

  it('avatar pill shows the initial and username, and opens Account', async () => {
    const { onTabChange, user } = await renderHeader({ 'profile.username': 'zyzy' })
    const pill = screen.getByRole('button', { name: 'zyzy, open Account' })
    expect(within(pill).getByText('Z')).toBeInTheDocument()
    expect(within(pill).getByText('zyzy')).toBeInTheDocument()
    await user.click(pill)
    expect(onTabChange).toHaveBeenCalledWith('account')
  })

  it('avatar pill shows the profile picture when there is one', async () => {
    const png = 'data:image/png;base64,iVBORw0KGgo='
    await renderHeader({ 'profile.username': 'Zyzy', 'profile.avatar': png })
    const pill = screen.getByRole('button', { name: 'Zyzy, open Account' })
    expect(pill.querySelector('img')).toHaveAttribute('src', png)
    expect(within(pill).queryByText('Z')).not.toBeInTheDocument()
  })
})
