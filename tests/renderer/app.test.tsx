// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { App } from '@renderer/app/App'
import { installFakeApi } from './fakeApi'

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

  it('the avatar pill opens Account', async () => {
    const user = await renderApp()
    await user.click(screen.getByRole('button', { name: 'Zyzy, open Account' }))
    expect(await panel('Account')).toBeInTheDocument()
  })
})
