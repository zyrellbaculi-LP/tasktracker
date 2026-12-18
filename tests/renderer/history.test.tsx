// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@renderer/components/Toast'
import { HistoryPage } from '@renderer/features/history/HistoryPage'
import { SettingsProvider } from '@renderer/hooks/useSettings'
import { ThemeProvider } from '@renderer/theme/ThemeProvider'
import type { NewTaskInput, TaskType } from '@shared/types'
import { installFakeApi, type FakeApi } from './fakeApi'

/** Thursday 17 December 2026, 15:00. */
const NOW = new Date(2026, 11, 17, 15, 0)
let api: FakeApi

async function seed(when: Date, over: Partial<NewTaskInput> = {}) {
  vi.setSystemTime(when)
  const task = await api.tasks.create({ taskName: 'Task', type: 'course', title: '', notes: '', ...over })
  vi.setSystemTime(NOW)
  return task
}

async function seedMany(day: number, course: number, assignment: number, month = 11) {
  const types: TaskType[] = [...Array<TaskType>(course).fill('course'), ...Array<TaskType>(assignment).fill('assignment')]
  for (const [i, type] of types.entries()) await seed(new Date(2026, month, day, 8, i), { type, taskName: `T${day}-${i}` })
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  api = installFakeApi()
  await seed(new Date(2026, 11, 7, 9, 0), { taskName: 'Week 50 task' })
  await seedMany(14, 2, 2)
  await seedMany(15, 4, 2)
  await seed(new Date(2026, 11, 17, 9, 42), { taskName: 'Storyboard revisions', title: 'Fire Safety Awareness – Module 3' })
  await seed(new Date(2026, 11, 17, 11, 10), { taskName: 'Export SCORM package', title: 'Data Protection Essentials' })
  await seed(new Date(2026, 11, 17, 13, 25), {
    taskName: 'Infographic redesign',
    type: 'assignment',
    title: 'Q1 Onboarding one-pager',
    notes: 'v2 sent to client'
  })
  await seed(new Date(2026, 11, 19, 10, 0), { taskName: 'Saturday task' })
})

afterEach(() => vi.useRealTimers())

async function renderHistory() {
  render(
    <SettingsProvider>
      <ThemeProvider>
        <ToastProvider>
          <HistoryPage />
        </ToastProvider>
      </ThemeProvider>
    </SettingsProvider>
  )
  await screen.findByRole('heading', { name: 'December 2026' })
  await screen.findByRole('button', { name: 'Thursday 17 December, 3 tasks' })
  return userEvent.setup()
}

const cell = (name: string | RegExp) => screen.getByRole('button', { name })
const summary = () => screen.getByRole('region', { name: /summary$/ })
const dots = (el: HTMLElement) => el.querySelectorAll('[data-dot]')

describe('Calendar month', () => {
  it('shows every week that touches the month, with week numbers', async () => {
    await renderHistory()
    for (const week of [49, 50, 51, 52, 53]) {
      expect(screen.getByRole('button', { name: `Week ${week}` })).toBeInTheDocument()
    }
    expect(screen.queryByRole('button', { name: 'Week 48' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Week 1' })).not.toBeInTheDocument()
  })

  it('labels each day with its count and shows a dot per task', async () => {
    await renderHistory()
    const tue = cell('Tuesday 15 December, 6 tasks')
    expect(within(tue).getByText('6 tasks')).toBeInTheDocument()
    expect(dots(tue)).toHaveLength(6)
    expect(cell('Wednesday 16 December, 0 tasks')).toBeInTheDocument()
    expect(cell('Monday 30 November, 0 tasks')).toBeInTheDocument()
  })

  it('marks today', async () => {
    await renderHistory()
    expect(cell(/^Thursday 17 December/)).toHaveAttribute('aria-current', 'date')
  })

  it('empty weekends cannot be clicked; weekends with tasks can', async () => {
    await renderHistory()
    expect(cell('Sunday 20 December, 0 tasks')).toBeDisabled()
    expect(cell('Saturday 19 December, 1 task')).toBeEnabled()
  })

  it('the filter changes the counts and dots', async () => {
    const user = await renderHistory()
    await user.click(screen.getByRole('radio', { name: 'Assignment' }))
    const tue = cell('Tuesday 15 December, 2 tasks')
    expect(dots(tue)).toHaveLength(2)
    expect(cell('Thursday 17 December, 1 task')).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'Course' }))
    expect(cell('Tuesday 15 December, 4 tasks')).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'All' }))
    expect(cell('Tuesday 15 December, 6 tasks')).toBeInTheDocument()
  })
})

describe('Month navigation', () => {
  it('previous / next buttons change the month', async () => {
    const user = await renderHistory()
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(await screen.findByRole('heading', { name: 'January 2027' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Previous month' }))
    await user.click(screen.getByRole('button', { name: 'Previous month' }))
    expect(await screen.findByRole('heading', { name: 'November 2026' })).toBeInTheDocument()
  })

  it('PageUp / PageDown change the month; T and the Today button come back', async () => {
    const user = await renderHistory()
    await user.keyboard('{PageDown}')
    expect(await screen.findByRole('heading', { name: 'January 2027' })).toBeInTheDocument()
    await user.keyboard('t')
    expect(await screen.findByRole('heading', { name: 'December 2026' })).toBeInTheDocument()
    await user.keyboard('{PageUp}{PageUp}')
    expect(await screen.findByRole('heading', { name: 'October 2026' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Today' }))
    expect(await screen.findByRole('heading', { name: 'December 2026' })).toBeInTheDocument()
  })

  it('February 2027 has exactly four rows', async () => {
    const user = await renderHistory()
    await user.keyboard('{PageDown}{PageDown}')
    await screen.findByRole('heading', { name: 'February 2027' })
    expect(screen.getAllByRole('button', { name: /^Week \d+$/ })).toHaveLength(4)
  })
})

describe('Keyboard in the grid', () => {
  it('arrow keys move focus between days, skipping disabled ones', async () => {
    const user = await renderHistory()
    cell(/^Thursday 17 December/).focus()
    await user.keyboard('{ArrowRight}')
    expect(cell(/^Friday 18 December/)).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(cell(/^Saturday 19 December/)).toHaveFocus()
    // Sunday 20 is empty (disabled): skipped
    await user.keyboard('{ArrowRight}')
    expect(cell(/^Monday 21 December/)).toHaveFocus()
    await user.keyboard('{ArrowUp}')
    expect(cell(/^Monday 14 December/)).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(cell(/^Friday 11 December/)).toHaveFocus()
  })

  it('PageUp, PageDown and T keep focus on a day of the new month', async () => {
    const user = await renderHistory()
    cell(/^Thursday 17 December/).focus()
    await user.keyboard('{PageUp}')
    await screen.findByRole('heading', { name: 'November 2026' })
    await waitFor(() => expect(document.activeElement).toHaveAttribute('aria-label', expect.stringMatching(/November, /)))
    await user.keyboard('t')
    await screen.findByRole('heading', { name: 'December 2026' })
    await waitFor(() => expect(cell(/^Thursday 17 December/)).toHaveFocus())
  })

  it('only one day is in the tab order', async () => {
    await renderHistory()
    const days = screen.getAllByRole('button', { name: /, \d+ tasks?$/ })
    expect(days.filter((d) => d.tabIndex === 0)).toHaveLength(1)
  })
})

describe('Day popover', () => {
  it('clicking a day opens its tasks next to it, in time order', async () => {
    const user = await renderHistory()
    await user.click(cell(/^Thursday 17 December/))
    const pop = screen.getByRole('dialog', { name: 'Thursday 17 Dec' })
    expect(pop).toHaveTextContent('3 tasks · Week 51')
    expect(within(pop).getAllByRole('button', { name: /·/ }).map((b) => b.textContent)).toEqual([
      'Storyboard revisions · 09:42',
      'Export SCORM package · 11:10',
      'Infographic redesign · 13:25'
    ])
    expect(pop).toHaveAttribute('data-side', 'left')
    expect(pop.contains(document.activeElement)).toBe(true)
  })

  it('opens to the right for Monday to Wednesday', async () => {
    const user = await renderHistory()
    await user.click(cell(/^Tuesday 15 December/))
    expect(screen.getByRole('dialog', { name: 'Tuesday 15 Dec' })).toHaveAttribute('data-side', 'right')
  })

  it('an empty weekday says so', async () => {
    const user = await renderHistory()
    await user.click(cell(/^Wednesday 16 December/))
    expect(within(screen.getByRole('dialog')).getByText('No tasks logged this day.')).toBeInTheDocument()
  })

  it('Escape closes it and focus returns to the day', async () => {
    const user = await renderHistory()
    await user.click(cell(/^Thursday 17 December/))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(cell(/^Thursday 17 December/)).toHaveFocus()
  })

  it('the close button, clicking outside, and clicking the same day close it', async () => {
    const user = await renderHistory()
    await user.click(cell(/^Thursday 17 December/))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(cell(/^Thursday 17 December/))
    await user.click(screen.getByRole('heading', { name: 'December 2026' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(cell(/^Thursday 17 December/))
    await user.click(cell(/^Thursday 17 December/))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('Tab stays inside the popover', async () => {
    const user = await renderHistory()
    await user.click(cell(/^Thursday 17 December/))
    const pop = screen.getByRole('dialog')
    for (let i = 0; i < 6; i++) {
      await user.tab()
      expect(pop.contains(document.activeElement)).toBe(true)
    }
    await user.tab({ shift: true })
    expect(pop.contains(document.activeElement)).toBe(true)
  })

  it('focusing a pill shows its title and notes', async () => {
    const user = await renderHistory()
    await user.click(cell(/^Thursday 17 December/))
    // Keyboard: Tab from the first pill (focused on open) to the third.
    await user.tab()
    await user.tab()
    const pill = screen.getByRole('button', { name: /^Infographic redesign/ })
    expect(pill).toHaveFocus()
    const tip = await screen.findByRole('tooltip')
    expect(tip).toHaveTextContent('Q1 Onboarding one-pager')
    expect(tip).toHaveTextContent('v2 sent to client')
    expect(pill).toHaveAccessibleDescription(/Q1 Onboarding one-pager/)
    await user.hover(screen.getByRole('button', { name: /^Storyboard revisions/ }))
    expect(screen.getByRole('tooltip')).toHaveTextContent('Fire Safety Awareness – Module 3')
    expect(screen.getAllByRole('tooltip')).toHaveLength(1)
  })

  it('the filter also filters the pills', async () => {
    const user = await renderHistory()
    await user.click(screen.getByRole('radio', { name: 'Assignment' }))
    await user.click(cell(/^Thursday 17 December/))
    const pop = screen.getByRole('dialog')
    expect(pop).toHaveTextContent('1 task · Week 51')
    expect(within(pop).getAllByRole('button', { name: /·/ })).toHaveLength(1)
  })

  it('clicking a pill opens the edit dialog; saving updates the calendar', async () => {
    const user = await renderHistory()
    await user.click(cell(/^Thursday 17 December/))
    await user.click(screen.getByRole('button', { name: /^Infographic redesign/ }))
    const dialog = screen.getByRole('dialog', { name: 'Edit task' })
    const date = within(dialog).getByLabelText('Date')
    await user.clear(date)
    await user.type(date, '2026-12-16')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(cell('Wednesday 16 December, 1 task')).toBeInTheDocument())
    expect(cell('Thursday 17 December, 2 tasks')).toBeInTheDocument()
  })

  it('Delete in the edit dialog removes a past task; Undo brings it back', async () => {
    const user = await renderHistory()
    await user.click(cell(/^Tuesday 15 December/))
    await user.click(screen.getByRole('button', { name: /^T15-0/ }))
    const dialog = screen.getByRole('dialog', { name: 'Edit task' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete task' }))

    expect(screen.queryByRole('dialog', { name: 'Edit task' })).not.toBeInTheDocument()
    await waitFor(() => expect(cell('Tuesday 15 December, 5 tasks')).toBeInTheDocument())
    const toast = screen.getByRole('status')
    expect(toast).toHaveTextContent('Task deleted')
    await user.click(within(toast).getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(cell('Tuesday 15 December, 6 tasks')).toBeInTheDocument())
    expect(screen.getByRole('status')).toHaveTextContent('Task restored')
  })

  it('moving a task to another day keeps focus in the popover', async () => {
    const user = await renderHistory()
    await user.click(cell(/^Thursday 17 December/))
    await user.click(screen.getByRole('button', { name: /^Infographic redesign/ }))
    const dialog = screen.getByRole('dialog', { name: 'Edit task' })
    const date = within(dialog).getByLabelText('Date')
    await user.clear(date)
    await user.type(date, '2026-12-16')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(cell('Thursday 17 December, 2 tasks')).toBeInTheDocument())
    const popover = screen.getByRole('dialog', { name: 'Thursday 17 Dec' })
    await waitFor(() => expect(popover).toContainElement(document.activeElement as HTMLElement))
  })

  it('Escape in the edit dialog closes only the dialog', async () => {
    const user = await renderHistory()
    await user.click(cell(/^Thursday 17 December/))
    await user.click(screen.getByRole('button', { name: /^Storyboard revisions/ }))
    expect(screen.getByRole('dialog', { name: 'Edit task' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Edit task' })).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Thursday 17 Dec' })).toBeInTheDocument()
  })
})

describe('Weekly summary', () => {
  it('starts on this week', async () => {
    await renderHistory()
    const s = summary()
    expect(s).toHaveAccessibleName('Week 51 summary')
    expect(s).toHaveTextContent('14 Dec – 20 Dec')
    expect(within(s).getByTestId('week-total')).toHaveTextContent('14')
    expect(s).toHaveTextContent('9 Course')
    expect(s).toHaveTextContent('5 Assignment')
    expect(within(s).getByTestId('busiest')).toHaveTextContent('Tuesday · 6')
    expect(within(s).getByTestId('average')).toHaveTextContent('3.5')
  })

  it('a week number selects that week', async () => {
    const user = await renderHistory()
    const w50 = screen.getByRole('button', { name: 'Week 50' })
    await user.click(w50)
    expect(w50).toHaveAttribute('aria-pressed', 'true')
    expect(summary()).toHaveAccessibleName('Week 50 summary')
    expect(within(summary()).getByTestId('week-total')).toHaveTextContent('1')
  })

  it('selecting a day moves the summary to its week and highlights that day', async () => {
    const user = await renderHistory()
    await user.click(cell(/^Monday 7 December/))
    expect(summary()).toHaveAccessibleName('Week 50 summary')
    expect(cell(/^Monday 7 December/)).toHaveAttribute('aria-pressed', 'true')
    const bars = within(summary()).getAllByRole('listitem')
    expect(bars.map((b) => b.getAttribute('aria-label'))[0]).toBe('Monday: 1 task')
    expect(bars[0]).toHaveAttribute('aria-current', 'true')
  })

})
