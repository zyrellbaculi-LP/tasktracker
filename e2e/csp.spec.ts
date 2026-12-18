import { expect, test } from '@playwright/test'
import { launchApp, type Launched } from './app'

/** PLAN 11: the shipped policy. The looser dev policy must never reach a build. */
const PROD_CSP = "default-src 'self'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'"

let run: Launched

test.beforeEach(async () => {
  run = await launchApp()
})

test.afterEach(async () => {
  await run.close()
})

test('the built page carries the strict production CSP', async () => {
  const csp = await run.page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  expect(csp).toBe(PROD_CSP)
})

test('the app itself causes no CSP violations', async () => {
  const { page, consoleProblems } = run
  for (const tab of ['History', 'Today']) {
    await page.getByRole('tab', { name: tab }).click()
    await expect(page.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true')
  }
  await page.getByRole('button', { name: /open Account$/ }).click()
  await expect(page.getByRole('region', { name: 'Account' })).toBeVisible()
  expect(consoleProblems.filter((text) => /Content Security Policy/i.test(text))).toEqual([])
})

// No eval probe: code run through page.evaluate comes from DevTools, which Chromium lets
// eval regardless of the page's CSP. The exact-policy test above proves 'unsafe-eval' is absent.
test('inline scripts and remote loads are refused', async () => {
  const result = await run.page.evaluate(async () => {
    const violations: string[] = []
    document.addEventListener('securitypolicyviolation', (event) => violations.push(event.effectiveDirective))
    const probe = window as unknown as Record<string, unknown>

    const script = document.createElement('script')
    script.textContent = 'window.__inlineRan = true'
    document.body.append(script)

    let fetchBlocked = false
    try {
      await fetch('https://example.com/')
    } catch {
      fetchBlocked = true
    }

    const img = document.createElement('img')
    const imgDone = new Promise((resolve) => img.addEventListener('error', resolve))
    img.src = 'https://example.com/pixel.png'
    document.body.append(img)
    await imgDone
    // Violation events are queued as tasks; let them arrive.
    await new Promise((resolve) => setTimeout(resolve, 100))

    return { inlineRan: probe['__inlineRan'] === true, fetchBlocked, violations }
  })

  expect(result.inlineRan).toBe(false)
  expect(result.fetchBlocked).toBe(true)
  expect(result.violations).toEqual(expect.arrayContaining(['script-src-elem', 'connect-src', 'img-src']))
})

test('the renderer is sandboxed and cannot open windows or navigate away', async () => {
  const { app, page } = run
  const start = page.url()
  const result = await page.evaluate(() => {
    const scope = window as unknown as Record<string, unknown>
    return { require: typeof scope['require'], process: typeof scope['process'], opened: window.open('https://example.com/') === null }
  })
  expect(result).toEqual({ require: 'undefined', process: 'undefined', opened: true })

  await page.evaluate(() => {
    window.location.href = 'https://example.com/'
  })
  await page.waitForTimeout(500)
  expect(page.url()).toBe(start)
  expect(app.windows()).toHaveLength(1)
})

test('there is no default menu, so its reload, zoom and DevTools shortcuts do nothing', async () => {
  const menu = await run.app.evaluate(({ Menu }) => Menu.getApplicationMenu())
  expect(menu).toBeNull()
})
