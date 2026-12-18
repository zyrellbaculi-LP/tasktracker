import { expect, test } from '@playwright/test'
import { endOfMonth, format, startOfMonth, subMonths } from 'date-fns'
import { launchApp, type Launched, type WindowWithApi } from './app'

/** "Opening a month with about 500 tasks feels instant" (PLAN Phase 10). */
const TASKS = 500
/** Well under the ~0.5 s where a click stops feeling immediate; measured in the renderer. */
const INSTANT_MS = 250

let run: Launched

test.beforeEach(async () => {
  run = await launchApp()
})

test.afterEach(async () => {
  await run.close()
})

test(`opening a month with ${TASKS} tasks is instant`, async () => {
  const { page } = run
  const month = subMonths(startOfMonth(new Date()), 1)
  const days = endOfMonth(month).getDate()
  const dates = Array.from({ length: TASKS }, (_, i) => format(new Date(month.getFullYear(), month.getMonth(), (i % days) + 1), 'yyyy-MM-dd'))

  // Seed last month through the app's own API: create, then move each task to its day.
  await page.evaluate(async (dates) => {
    const { api } = window as unknown as WindowWithApi
    for (const [i, date] of dates.entries()) {
      const task = await api.tasks.create({
        taskName: `Seeded task ${i + 1}`,
        type: i % 3 === 0 ? 'assignment' : 'course',
        title: `Title ${i % 40}`,
        notes: ''
      })
      await api.tasks.update(task.id, { date })
    }
  }, dates)

  await page.getByRole('tab', { name: 'History' }).click()
  await expect(page.getByRole('button', { name: 'Previous month' })).toBeVisible()

  // Day 1 holds ceil(500 / days) tasks; its label appears once the month's counts are drawn.
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const label = `${format(first, 'EEEE d MMMM')}, ${Math.ceil(TASKS / days)} tasks`
  const elapsed = await page.evaluate(async (label) => {
    const start = performance.now()
    document.querySelector<HTMLButtonElement>('button[aria-label="Previous month"]')?.click()
    while (!document.querySelector(`button[aria-label="${label}"]`)) {
      if (performance.now() - start > 5000) throw new Error(`no cell labelled "${label}"`)
      await new Promise(requestAnimationFrame)
    }
    return performance.now() - start
  }, label)

  console.log(`Month with ${TASKS} tasks drawn in ${elapsed.toFixed(0)} ms`)
  expect(elapsed).toBeLessThan(INSTANT_MS)

  // Its busiest day's popover opens just as fast.
  const opened = await page.evaluate(async (label) => {
    const start = performance.now()
    document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)?.click()
    while (!document.querySelector('[role="dialog"] li')) {
      if (performance.now() - start > 5000) throw new Error('popover did not open')
      await new Promise(requestAnimationFrame)
    }
    return performance.now() - start
  }, label)
  console.log(`Day popover opened in ${opened.toFixed(0)} ms`)
  expect(opened).toBeLessThan(INSTANT_MS)
})
