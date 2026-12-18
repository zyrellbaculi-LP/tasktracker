import { expect, test } from '@playwright/test'
import { launchApp, type Launched } from './app'

let run: Launched

test.beforeEach(async () => {
  run = await launchApp()
})

test.afterEach(async () => {
  await run.close()
})

// The outer bounds add Windows' 1px resize border; the page itself gets 1280×800.
test('the window opens with a 1280×800 page (PLAN 7)', async () => {
  const size = await run.app.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows()[0]
    return win && { bounds: win.getBounds(), content: win.getContentBounds() }
  })
  expect(size?.content).toMatchObject({ width: 1280, height: 800 })
  expect(await run.page.evaluate(() => [window.innerWidth, window.innerHeight])).toEqual([1280, 800])
})
