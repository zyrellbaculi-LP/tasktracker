// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { App } from '@renderer/app/App'
import { installFakeApi, type FakeApi } from './fakeApi'

async function renderApp() {
  installFakeApi({ 'profile.username': 'Zyzy' })
  render(<App />)
  await screen.findByRole('banner')
  return userEvent.setup()
}

const panel = (name: string) => screen.findByRole('tabpanel', { name })

describe('App shell', () => {
  it('opens on Today', async () => {
    await renderApp()
    expect(await panel('Today')).toBeInTheDocument()
  })

  it('switches tabs from the header', async () => {
    const user = await renderApp()
    await user.click(screen.getByRole('tab', { name: 'History' }))
    expect(await panel('History')).toBeInTheDocument()
    expect(screen.queryByRole('tabpanel', { name: 'Today' })).not.toBeInTheDocument()
  })

  it('Ctrl+1, Ctrl+2 and Ctrl+3 switch tabs', async () => {
    const user = await renderApp()
    await user.keyboard('{Control>}2{/Control}')
    expect(await panel('History')).toBeInTheDocument()
    await user.keyboard('{Control>}3{/Control}')
    expect(await panel('Account')).toBeInTheDocument()
    await user.keyboard('{Control>}1{/Control}')
    expect(await panel('Today')).toBeInTheDocument()
  })

  it('ignores the digits without Ctrl, or with other modifiers', async () => {
    const user = await renderApp()
    await user.keyboard('2')
    await user.keyboard('{Control>}{Shift>}3{/Shift}{/Control}')
    await user.keyboard('{Control>}{Alt>}2{/Alt}{/Control}')
    expect(await panel('Today')).toBeInTheDocument()
  })

  it('Ctrl+N goes to Today and focuses Task Name', async () => {
    const user = await renderApp()
    await user.keyboard('{Control>}3{/Control}')
    await panel('Account')
    await user.keyboard('{Control>}n{/Control}')
    expect(await panel('Today')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Task Name' })).toHaveFocus())
  })

  it('the tray\'s "Log a task…" goes to Today and focuses Task Name', async () => {
    const user = await renderApp()
    await user.keyboard('{Control>}2{/Control}')
    await panel('History')
    act(() => (window.api as FakeApi).emitNewTask())
    expect(await panel('Today')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Task Name' })).toHaveFocus())
  })

  it('stops listening to the tray when it unmounts', async () => {
    await renderApp()
    expect((window.api as FakeApi).newTaskListenerCount()).toBe(1)
    cleanup()
    expect((window.api as FakeApi).newTaskListenerCount()).toBe(0)
  })

  it('Ctrl+N on Today focuses Task Name', async () => {
    const user = await renderApp()
    await user.click(await screen.findByRole('textbox', { name: /notes/i }))
    await user.keyboard('{Control>}n{/Control}')
    expect(screen.getByRole('textbox', { name: 'Task Name' })).toHaveFocus()
  })

  it('the avatar pill opens Account', async () => {
    const user = await renderApp()
    await user.click(screen.getByRole('button', { name: 'Zyzy, open Account' }))
    expect(await panel('Account')).toBeInTheDocument()
  })
})
