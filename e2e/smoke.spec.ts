import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { format } from 'date-fns'
import { weekKey } from '../src/shared/week'
import { launchApp, type Launched } from './app'

let run: Launched

test.beforeEach(async () => {
  run = await launchApp()
})

test.afterEach(async () => {
  await run.close()
})

test('log a task, find it on Today and in History, then export the week', async () => {
  const { page, exportDir } = run
  const today = new Date()

  // Log a task on Today.
  await page.getByLabel('Task Name').fill('Storyboard revisions')
  await page.getByLabel('Title', { exact: true }).fill('Data Protection Essentials')
  await page.getByLabel('Notes').fill('Second pass')
  await page.getByRole('button', { name: 'Save task' }).click()

  // It shows in Today's list.
  const list = page.getByRole('list', { name: 'Completed today' })
  await expect(list.getByText('Storyboard revisions')).toBeVisible()

  // History: today's cell counts it, and its popover lists it.
  await page.getByRole('tab', { name: 'History' }).click()
  const cell = page.getByRole('button', { name: `${format(today, 'EEEE d MMMM')}, 1 task` })
  await expect(cell).toBeVisible()
  await cell.click()
  const popover = page.getByRole('dialog')
  await expect(popover.getByText('Storyboard revisions')).toBeVisible()
  await popover.getByRole('button', { name: 'Close' }).click()
  await expect(popover).toBeHidden()

  // Export this week: the test hook writes straight to the export folder.
  const week = weekKey(today)
  await page.getByRole('button', { name: 'Excel (.xlsx)' }).click()
  await expect(page.getByText(`Saved TaskTracker_${week}.xlsx`)).toBeVisible()
  const xlsx = join(exportDir, `TaskTracker_${week}.xlsx`)
  expect(readFileSync(xlsx).subarray(0, 2).toString()).toBe('PK') // a zip, as every .xlsx is

  await page.getByRole('button', { name: 'PDF report' }).click()
  await expect(page.getByText(`Saved TaskTracker_${week}.pdf`)).toBeVisible()
  const pdf = join(exportDir, `TaskTracker_${week}.pdf`)
  expect(existsSync(pdf)).toBe(true)
  expect(readFileSync(pdf).subarray(0, 5).toString()).toBe('%PDF-')
})
