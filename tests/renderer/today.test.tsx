// @vitest-environment jsdom
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@renderer/components/Toast'
import { TodayPage } from '@renderer/features/today/TodayPage'
import { SettingsProvider } from '@renderer/hooks/useSettings'
import { ThemeProvider } from '@renderer/theme/ThemeProvider'
import type { NewTaskInput } from '@shared/types'
import { installFakeApi, type FakeApi } from './fakeApi'

/** Thursday 17 December 2026, 09:42 local time. */
const NOW = new Date(2026, 11, 17, 9, 42)

let api: FakeApi

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  api = installFakeApi()
})

afterEach(() => {
  vi.useRealTimers()
})

const task = (over: Partial<NewTaskInput> = {}): NewTaskInput => ({
  taskName: 'Storyboard revisions',
  type: 'course',
  title: 'Fire Safety Awareness – Module 3',
  notes: '',
  ...over
})

/** Creates a task as if it was saved at `when`. */
async function seed(when: Date, input: NewTaskInput) {
  vi.setSystemTime(when)
  const created = await api.tasks.create(input)
  vi.setSystemTime(NOW)
  return created
}

async function renderToday() {
  render(
    <SettingsProvider>
      <ThemeProvider>
        <ToastProvider>
          <TodayPage />
        </ToastProvider>
      </ThemeProvider>
    </SettingsProvider>
  )
  await screen.findByRole('heading', { name: 'Log a task' })
  return userEvent.setup()
}

const list = () => screen.getByRole('list', { name: 'Completed today' })
const cards = () => within(list()).queryAllByRole('listitem')
const nameField = () => screen.getByRole('textbox', { name: 'Task Name' })
const titleField = () => screen.getByRole('combobox', { name: 'Title' })

describe('Log a task form', () => {
  it('the title list is only referenced while it is open', async () => {
    const user = await renderToday()
    expect(titleField()).not.toHaveAttribute('aria-controls')
    await seed(new Date(2026, 11, 16, 9, 0), task({ title: 'Fire Safety' }))
    await user.type(titleField(), 'Fi')
    const listbox = await screen.findByRole('listbox')
    expect(titleField()).toHaveAttribute('aria-controls', listbox.id)
  })

  it('shows the live date chip', async () => {
    await renderToday()
    expect(screen.getByText('Thu 17 Dec 2026 · Week 51')).toBeInTheDocument()
  })

  it('saves a task: the card appears, the form clears, a toast confirms', async () => {
    const user = await renderToday()
    await user.type(nameField(), 'Storyboard revisions')
    await user.type(titleField(), 'Fire Safety Awareness – Module 3')
    await user.type(screen.getByRole('textbox', { name: /notes/i }), 'v2 sent to client')
    await user.click(screen.getByRole('button', { name: 'Save task' }))

    const card = await within(list()).findByRole('listitem')
    expect(within(card).getByText('Storyboard revisions')).toBeInTheDocument()
    expect(within(card).getByText('Fire Safety Awareness – Module 3')).toBeInTheDocument()
    expect(within(card).getByText('Course')).toBeInTheDocument()
    expect(within(card).getByText('09:42')).toBeInTheDocument()

    expect(nameField()).toHaveValue('')
    expect(titleField()).toHaveValue('')
    expect(screen.getByRole('status')).toHaveTextContent('Task saved to Week 51')
    expect(screen.getByRole('button', { name: /saved/i })).toBeInTheDocument()
    expect(nameField()).toHaveFocus()
    expect(await api.tasks.byDate('2026-12-17')).toHaveLength(1)
  })

  it('does not save without a task name, and says why', async () => {
    const user = await renderToday()
    await user.type(titleField(), 'Some course')
    await user.click(screen.getByRole('button', { name: 'Save task' }))

    expect(nameField()).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Task name is required')).toBeInTheDocument()
    expect(await api.tasks.byDate('2026-12-17')).toEqual([])

    await user.type(nameField(), 'x')
    expect(nameField()).toHaveAttribute('aria-invalid', 'false')
    expect(screen.queryByText('Task name is required')).not.toBeInTheDocument()
  })

  it('a name of only spaces counts as empty', async () => {
    const user = await renderToday()
    await user.type(nameField(), '   ')
    await user.click(screen.getByRole('button', { name: 'Save task' }))
    expect(screen.getByText('Task name is required')).toBeInTheDocument()
    expect(await api.tasks.byDate('2026-12-17')).toEqual([])
  })

  it('Ctrl+Enter saves from anywhere in the form', async () => {
    const user = await renderToday()
    await user.type(nameField(), 'Export SCORM package')
    await user.click(screen.getByRole('textbox', { name: /notes/i }))
    await user.keyboard('{Control>}{Enter}{/Control}')
    expect(await within(list()).findByText('Export SCORM package')).toBeInTheDocument()
  })

  it('Enter alone in a text field does not save', async () => {
    const user = await renderToday()
    await user.type(nameField(), 'Half typed{Enter}')
    expect(await api.tasks.byDate('2026-12-17')).toEqual([])
  })

  it('Type defaults to Course and saves the chosen type', async () => {
    const user = await renderToday()
    expect(screen.getByRole('radio', { name: 'Course' })).toHaveAttribute('aria-checked', 'true')
    expect(titleField()).toHaveAttribute('placeholder', expect.stringMatching(/^Course name/))

    await user.click(screen.getByRole('radio', { name: 'Assignment' }))
    expect(titleField()).toHaveAttribute('placeholder', expect.stringMatching(/^Asset name/))
    await user.type(nameField(), 'Infographic redesign')
    await user.click(screen.getByRole('button', { name: 'Save task' }))

    const card = await within(list()).findByRole('listitem')
    expect(within(card).getByText('Assignment')).toBeInTheDocument()
  })

  it('remembers the last-used type', async () => {
    const user = await renderToday()
    await user.click(screen.getByRole('radio', { name: 'Assignment' }))
    await user.type(nameField(), 'Poster')
    await user.click(screen.getByRole('button', { name: 'Save task' }))
    await within(list()).findByText('Poster')
    expect(screen.getByRole('radio', { name: 'Assignment' })).toHaveAttribute('aria-checked', 'true')
  })

  it('suggests previous titles; arrow keys and Enter accept one', async () => {
    await seed(new Date(2026, 11, 14, 10, 0), task({ title: 'Data Protection Essentials' }))
    const user = await renderToday()
    await user.type(titleField(), 'data')

    const option = await screen.findByRole('option', { name: 'Data Protection Essentials' })
    expect(titleField()).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard('{ArrowDown}')
    expect(option).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{Enter}')

    expect(titleField()).toHaveValue('Data Protection Essentials')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(await api.tasks.byDate('2026-12-17')).toEqual([])
  })

  it('Escape closes the suggestions without changing the title', async () => {
    await seed(new Date(2026, 11, 14, 10, 0), task({ title: 'Data Protection Essentials' }))
    const user = await renderToday()
    await user.type(titleField(), 'Da')
    await screen.findByRole('option', { name: 'Data Protection Essentials' })
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(titleField()).toHaveValue('Da')
  })
})

describe('Completed today', () => {
  it('shows an empty state before the first task', async () => {
    await renderToday()
    expect(screen.getByText('Nothing logged yet today. Your first task will land here.')).toBeInTheDocument()
  })

  it('lists only today, oldest first, with type counts', async () => {
    await seed(new Date(2026, 11, 16, 9, 0), task({ taskName: 'Yesterday' }))
    await seed(new Date(2026, 11, 17, 11, 10), task({ taskName: 'Export SCORM package' }))
    await seed(new Date(2026, 11, 17, 9, 42), task({ taskName: 'Storyboard revisions' }))
    await seed(new Date(2026, 11, 17, 13, 25), task({ taskName: 'Infographic redesign', type: 'assignment' }))
    await renderToday()

    await waitFor(() => expect(cards()).toHaveLength(3))
    expect(cards().map((c) => within(c).getAllByRole('button')[0]!.getAttribute('aria-label'))).toEqual([
      'Edit Storyboard revisions',
      'Edit Export SCORM package',
      'Edit Infographic redesign'
    ])
    const counts = screen.getByRole('group', { name: 'Today’s counts' })
    expect(counts).toHaveTextContent('3tasks')
    expect(counts).toHaveTextContent('2Course')
    expect(counts).toHaveTextContent('1Assignment')
  })

  it('delete removes the card; Undo puts it back in its original place', async () => {
    await seed(new Date(2026, 11, 17, 9, 0), task({ taskName: 'A' }))
    await seed(new Date(2026, 11, 17, 10, 0), task({ taskName: 'B' }))
    await seed(new Date(2026, 11, 17, 11, 0), task({ taskName: 'C' }))
    const user = await renderToday()
    await waitFor(() => expect(cards()).toHaveLength(3))

    await user.click(screen.getByRole('button', { name: 'Delete B' }))
    await waitFor(() => expect(cards()).toHaveLength(2))
    const toast = screen.getByRole('status')
    expect(toast).toHaveTextContent('Task deleted')

    await user.click(within(toast).getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(cards()).toHaveLength(3))
    expect(cards().map((c) => within(c).getAllByRole('button')[0]!.getAttribute('aria-label'))).toEqual([
      'Edit A',
      'Edit B',
      'Edit C'
    ])
    expect(screen.getByRole('status')).toHaveTextContent('Task restored')
  })

  it('Delete in the edit dialog removes the card, with Undo', async () => {
    await seed(new Date(2026, 11, 17, 9, 0), task({ taskName: 'A' }))
    await seed(new Date(2026, 11, 17, 10, 0), task({ taskName: 'B' }))
    const user = await renderToday()
    await user.click(await screen.findByRole('button', { name: 'Edit B' }))
    await user.click(within(screen.getByRole('dialog', { name: 'Edit task' })).getByRole('button', { name: 'Delete task' }))

    expect(screen.queryByRole('dialog', { name: 'Edit task' })).not.toBeInTheDocument()
    await waitFor(() => expect(cards()).toHaveLength(1))
    await user.click(within(screen.getByRole('status')).getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(cards()).toHaveLength(2))
  })

  it('after deleting a card, focus moves to the next card', async () => {
    await seed(new Date(2026, 11, 17, 9, 0), task({ taskName: 'A' }))
    await seed(new Date(2026, 11, 17, 10, 0), task({ taskName: 'B' }))
    await seed(new Date(2026, 11, 17, 11, 0), task({ taskName: 'C' }))
    const user = await renderToday()
    await user.click(await screen.findByRole('button', { name: 'Delete B' }))
    await waitFor(() => expect(cards()).toHaveLength(2))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Edit C' })).toHaveFocus())
    await user.click(screen.getByRole('button', { name: 'Delete C' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Edit A' })).toHaveFocus())
  })

  it('a task saved just after midnight shows at once on the new day', async () => {
    vi.setSystemTime(new Date(2026, 11, 17, 23, 59, 50))
    const user = await renderToday()
    vi.setSystemTime(new Date(2026, 11, 18, 0, 0, 5))
    await user.type(nameField(), 'Past midnight')
    await user.click(screen.getByRole('button', { name: 'Save task' }))
    await waitFor(() => expect(within(list()).getByText('Past midnight')).toBeInTheDocument())
    expect(screen.getByText('Fri 18 Dec 2026 · Week 51')).toBeInTheDocument()
  })

  it('the edit dialog shows the date as the app writes it, not in the system format', async () => {
    await seed(new Date(2026, 11, 17, 9, 0), task({ taskName: 'Storyboard' }))
    const user = await renderToday()
    await user.click(await screen.findByRole('button', { name: 'Edit Storyboard' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit task' })
    expect(within(dialog).getByText('Thu 17 Dec 2026')).toBeInTheDocument()
    const date = within(dialog).getByLabelText('Date')
    await user.clear(date)
    await user.type(date, '2026-12-16')
    expect(within(dialog).getByText('Wed 16 Dec 2026')).toBeInTheDocument()
  })

  it('clicking a card opens the edit dialog; saving updates the card', async () => {
    await seed(new Date(2026, 11, 17, 9, 0), task({ taskName: 'Storyboard', notes: 'first pass' }))
    const user = await renderToday()
    await user.click(await screen.findByRole('button', { name: 'Edit Storyboard' }))

    const dialog = screen.getByRole('dialog', { name: 'Edit task' })
    const name = within(dialog).getByRole('textbox', { name: 'Task Name' })
    expect(name).toHaveValue('Storyboard')
    expect(within(dialog).getByRole('textbox', { name: /notes/i })).toHaveValue('first pass')
    await user.clear(name)
    await user.type(name, 'Storyboard revisions')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    expect(await within(list()).findByText('Storyboard revisions')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('the edit dialog refuses an empty name and Escape discards changes', async () => {
    await seed(new Date(2026, 11, 17, 9, 0), task({ taskName: 'Storyboard' }))
    const user = await renderToday()
    await user.click(await screen.findByRole('button', { name: 'Edit Storyboard' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit task' })
    await user.clear(within(dialog).getByRole('textbox', { name: 'Task Name' }))
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    expect(within(dialog).getByText('Task name is required')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(within(list()).getByText('Storyboard')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit Storyboard' })).toHaveFocus()
  })

  it('moving a task to another day takes it off today’s list', async () => {
    await seed(new Date(2026, 11, 17, 9, 0), task({ taskName: 'Storyboard' }))
    const user = await renderToday()
    await user.click(await screen.findByRole('button', { name: 'Edit Storyboard' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit task' })
    const date = within(dialog).getByLabelText('Date')
    expect(date).toHaveAttribute('max', '2026-12-17')
    await user.clear(date)
    await user.type(date, '2026-12-15')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(cards()).toHaveLength(0))
    expect((await api.tasks.byDate('2026-12-15')).map((t) => t.taskName)).toEqual(['Storyboard'])
  })
})

describe('Week strip', () => {
  it('summarises this week: range, total, busiest day and Mon–Fri bars', async () => {
    for (const [day, n] of [[14, 4], [15, 6], [16, 3], [17, 3]] as const) {
      for (let i = 0; i < n; i++) await seed(new Date(2026, 11, day, 8, i), task())
    }
    await seed(new Date(2026, 11, 19, 10, 0), task({ type: 'assignment' })) // Saturday counts in the total
    await renderToday()

    const strip = screen.getByRole('region', { name: 'This week' })
    expect(within(strip).getByText('THIS WEEK · 14–20 DEC')).toBeInTheDocument()
    await waitFor(() => expect(within(strip).getByText('17 tasks')).toBeInTheDocument())
    expect(within(strip).getByText('Busiest day: Tuesday')).toBeInTheDocument()

    const bars = within(strip).getAllByRole('listitem')
    expect(bars.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Monday: 4 tasks',
      'Tuesday: 6 tasks',
      'Wednesday: 3 tasks',
      'Thursday: 3 tasks',
      'Friday: 0 tasks'
    ])
    expect(bars[3]).toHaveAttribute('aria-current', 'date')
  })

  it('updates when a task is saved', async () => {
    const user = await renderToday()
    const strip = screen.getByRole('region', { name: 'This week' })
    expect(within(strip).getByText('0 tasks')).toBeInTheDocument()
    await user.type(nameField(), 'One')
    await user.click(screen.getByRole('button', { name: 'Save task' }))
    await waitFor(() => expect(within(strip).getByText('1 task')).toBeInTheDocument())
  })
})

describe('Midnight rollover', () => {
  it('moves the date chip and the list to the new day', async () => {
    vi.setSystemTime(new Date(2026, 11, 17, 23, 59, 50))
    await seed(new Date(2026, 11, 17, 23, 0), task({ taskName: 'Late task' }))
    vi.setSystemTime(new Date(2026, 11, 17, 23, 59, 50))
    await renderToday()
    await within(list()).findByText('Late task')

    vi.setSystemTime(new Date(2026, 11, 18, 0, 0, 5))
    act(() => {
      window.dispatchEvent(new Event('focus'))
    })

    expect(await screen.findByText('Fri 18 Dec 2026 · Week 51')).toBeInTheDocument()
    await waitFor(() => expect(cards()).toHaveLength(0))
  })
})
