import { expect, test } from '@playwright/test'
import { launchApp, type Launched } from './app'

/** Phase 11 acceptance: fresh install → name → skip → Today → restart shows no Welcome. */
let run: Launched | undefined
let restarted: Launched | undefined

test.afterEach(async () => {
  await restarted?.close()
  await run?.close()
  restarted = undefined
  run = undefined
})

test('a fresh install sets up once, and a restart goes straight to Today', async () => {
  run = await launchApp({ onboarding: 'show' })
  const { page } = run

  // No header, tabs or shortcuts while setting up.
  await expect(page.getByRole('banner')).toHaveCount(0)
  await expect(page.getByRole('tablist')).toHaveCount(0)
  const name = page.getByRole('textbox', { name: 'Username' })
  await expect(name).toBeFocused()

  // An empty name can't continue.
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('alert')).toHaveText('Please enter a username to continue.')

  await name.fill('Zyzy')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Nice to meet you, Zyzy!' })).toBeVisible()
  // The bundled animal artwork loads in the packaged page (under the production CSP).
  const cat = page.getByRole('button', { name: 'Cat avatar' }).locator('img')
  await expect.poll(() => cat.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)

  await page.getByRole('button', { name: 'Skip for now' }).click()
  await expect(page.getByRole('heading', { name: 'You’re all set, Zyzy!' })).toBeVisible()
  await page.getByRole('button', { name: 'Start tracking' }).click()

  await expect(page.getByRole('tabpanel', { name: 'Today' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: /Task name/i })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Zyzy, open Account' })).toBeVisible()
  expect(run.consoleProblems).toEqual([])

  // Restart on the same data; the second run deletes the folders when it closes.
  const { root } = run
  await run.close({ keepData: true })
  run = undefined
  restarted = await launchApp({ root, onboarding: 'done' })
  await expect(restarted.page.getByRole('button', { name: 'Zyzy, open Account' })).toBeVisible()
  await expect(restarted.page.getByRole('heading', { name: 'First, what should we call you?' })).toHaveCount(0)
})

test('a hidden start still shows the window while setup is needed', async () => {
  const hidden = await launchApp({ onboarding: 'show', args: ['--hidden'] })
  run = hidden
  await expect.poll(() => hidden.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isVisible())).toBe(true)
})
