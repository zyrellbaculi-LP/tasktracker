// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '@renderer/app/App'
import { installFakeApi, type FakeApi } from './fakeApi'

let api: FakeApi

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 17, 15, 0))
})
afterEach(() => vi.useRealTimers())

async function openTab(name: 'History' | 'Account') {
  api = installFakeApi({ 'profile.username': 'Zyzy' })
  render(<App />)
  const user = userEvent.setup()
  if (name === 'Account') {
    await user.click(await screen.findByRole('button', { name: 'Zyzy, open Account' }))
    await screen.findByRole('region', { name })
  } else {
    await user.click(await screen.findByRole('tab', { name }))
    await screen.findByRole('tabpanel', { name })
  }
  return user
}

const toast = () => screen.getByRole('status')

describe('History: export this week', () => {
  it('Excel export saves the selected week and offers to show the file', async () => {
    const user = await openTab('History')
    const button = await screen.findByRole('button', { name: 'Excel (.xlsx)' })
    await user.click(button)
    await waitFor(() => expect(toast()).toHaveTextContent('Saved TaskTracker_2026-W51.xlsx'))
    expect(api.dataCalls[0]).toEqual(['exportWeekXlsx', '2026-W51'])

    await user.click(within(toast()).getByRole('button', { name: 'Show in folder' }))
    expect(api.dataCalls.at(-1)).toEqual(['showInFolder', 'C:\\Exports\\TaskTracker_2026-W51.xlsx'])
  })

  it('PDF export follows the week picked in the calendar', async () => {
    const user = await openTab('History')
    await user.click(await screen.findByRole('button', { name: 'Week 50' }))
    await user.click(screen.getByRole('button', { name: 'PDF report' }))
    await waitFor(() => expect(api.dataCalls[0]).toEqual(['exportWeekPdf', '2026-W50']))
    await waitFor(() => expect(toast()).toHaveTextContent('Saved TaskTracker_2026-W51.pdf'))
    // (the fake answers with a fixed path; the week asked for is what matters)
  })

  it('cancelling the save dialog shows nothing', async () => {
    const user = await openTab('History')
    api.dataAnswers.exportWeekXlsx = null
    await user.click(await screen.findByRole('button', { name: 'Excel (.xlsx)' }))
    await waitFor(() => expect(api.dataCalls).toHaveLength(1))
    expect(toast()).toBeEmptyDOMElement()
  })

  it('a failed export says why', async () => {
    const user = await openTab('History')
    api.dataAnswers.exportWeekPdf = new Error('The file is open in another program.')
    await user.click(await screen.findByRole('button', { name: 'PDF report' }))
    await waitFor(() => expect(toast()).toHaveTextContent('Export failed: The file is open in another program.'))
  })
})

describe('Account: your data', () => {
  it('Back up now saves a backup and offers to show it', async () => {
    const user = await openTab('Account')
    await user.click(screen.getByRole('button', { name: 'Back up now' }))
    await waitFor(() => expect(toast()).toHaveTextContent('Backup saved: TaskTracker-backup-2026-12-17.db'))
    expect(within(toast()).getByRole('button', { name: 'Show in folder' })).toBeInTheDocument()
  })

  it('Export all saves every task', async () => {
    const user = await openTab('Account')
    await user.click(screen.getByRole('button', { name: 'Export all (.xlsx)' }))
    await waitFor(() => expect(toast()).toHaveTextContent('Saved TaskTracker_all_2026-12-17.xlsx'))
    expect(api.dataCalls[0]).toEqual(['exportAllXlsx'])
  })

  it('Restore asks the main process (which confirms, restores and reloads)', async () => {
    const user = await openTab('Account')
    await user.click(screen.getByRole('button', { name: 'Restore from backup' }))
    await waitFor(() => expect(api.dataCalls[0]).toEqual(['restore']))
    expect(toast()).toBeEmptyDOMElement()
  })

  it('a backup that cannot be restored says why', async () => {
    const user = await openTab('Account')
    api.dataAnswers.restore = new Error('This file isn’t a TaskTracker backup.')
    await user.click(screen.getByRole('button', { name: 'Restore from backup' }))
    await waitFor(() => expect(toast()).toHaveTextContent('Restore failed: This file isn’t a TaskTracker backup.'))
  })

  it('a button is busy while its tool runs', async () => {
    const user = await openTab('Account')
    let finish: (value: string | null) => void = () => undefined
    api.data.backup = () => new Promise((resolve) => (finish = resolve))
    await user.click(screen.getByRole('button', { name: 'Back up now' }))
    expect(screen.getByRole('button', { name: 'Back up now' })).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('button', { name: 'Back up now' })).toBeDisabled()
    finish(null)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Back up now' })).toBeEnabled())
  })
})
