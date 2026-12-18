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
/** Account is opened from the avatar pill, not a tab. */
const account = () => screen.findByRole('region', { name: 'Account' })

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

  it('Ctrl+1 and Ctrl+2 switch tabs; Ctrl+3 opens Account', async () => {
    const user = await renderApp()
    await user.keyboard('{Control>}2{/Control}')
    expect(await panel('History')).toBeInTheDocument()
    await user.keyboard('{Control>}3{/Control}')
    expect(await account()).toBeInTheDocument()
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
    await account()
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
    expect(await account()).toBeInTheDocument()
  })

  it('there is no Account tab', async () => {
    await renderApp()
    expect(screen.queryByRole('tab', { name: 'Account' })).not.toBeInTheDocument()
  })

  it('a half-typed task survives a trip to History and Account', async () => {
    const user = await renderApp()
    await user.type(await screen.findByRole('textbox', { name: 'Task Name' }), 'Storyboard')
    await user.click(screen.getByRole('radio', { name: /assignment/i }))
    await user.type(screen.getByRole('combobox', { name: 'Title' }), 'Q1 one-pager')
    await user.type(screen.getByRole('textbox', { name: /notes/i }), 'v2')
    await user.click(screen.getByRole('tab', { name: 'History' }))
    await panel('History')
    await user.keyboard('{Control>}3{/Control}')
    await account()
    await user.click(screen.getByRole('tab', { name: 'Today' }))

    expect(await screen.findByRole('textbox', { name: 'Task Name' })).toHaveValue('Storyboard')
    expect(screen.getByRole('radio', { name: /assignment/i })).toBeChecked()
    expect(screen.getByRole('combobox', { name: 'Title' })).toHaveValue('Q1 one-pager')
    expect(screen.getByRole('textbox', { name: /notes/i })).toHaveValue('v2')
  })

  it('saving clears the draft for the next task', async () => {
    const user = await renderApp()
    await user.type(await screen.findByRole('textbox', { name: 'Task Name' }), 'Storyboard')
    await user.click(screen.getByRole('button', { name: 'Save task' }))
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Task Name' })).toHaveValue(''))
    await user.click(screen.getByRole('tab', { name: 'History' }))
    await panel('History')
    await user.click(screen.getByRole('tab', { name: 'Today' }))
    expect(await screen.findByRole('textbox', { name: 'Task Name' })).toHaveValue('')
  })
})
