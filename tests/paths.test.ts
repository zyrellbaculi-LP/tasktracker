import { describe, expect, it } from 'vitest'
import { displayDataPath } from '../src/main/paths'

describe('displayDataPath', () => {
  const appData = 'C:\\Users\\Someone\\AppData\\Roaming'

  it('shows the AppData part as %AppData%', () => {
    expect(displayDataPath(`${appData}\\TaskTracker\\tasktracker.db`, appData)).toBe(
      '%AppData%\\TaskTracker\\tasktracker.db'
    )
  })

  it('ignores case and a trailing slash on the AppData folder', () => {
    expect(displayDataPath('c:\\users\\someone\\appdata\\roaming\\TaskTracker\\t.db', `${appData}\\`)).toBe(
      '%AppData%\\TaskTracker\\t.db'
    )
  })

  it('leaves a path outside AppData unchanged', () => {
    expect(displayDataPath('D:\\Data\\tasktracker.db', appData)).toBe('D:\\Data\\tasktracker.db')
  })

  it('does not match a folder that only starts with the same letters', () => {
    expect(displayDataPath(`${appData}Old\\x.db`, appData)).toBe(`${appData}Old\\x.db`)
  })
})
