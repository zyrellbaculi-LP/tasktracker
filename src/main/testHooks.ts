import { isAbsolute } from 'node:path'

export interface TestOverrides {
  /** Exports skip the save dialog and are written here (the e2e tests can't click native dialogs). */
  exportDir?: string
  /** Replaces %APPDATA%\TaskTracker, so tests never touch real data. */
  userDataDir?: string
}

const absolute = (value: string | undefined) => {
  const trimmed = value?.trim()
  return trimmed && isAbsolute(trimmed) ? trimmed : undefined
}

/**
 * Test-only hooks (PLAN Phase 10), read from the environment. The installed app
 * ignores them, so a stray variable can't redirect a real user's data or exports.
 */
export function testOverrides(env: Record<string, string | undefined>, isPackaged: boolean): TestOverrides {
  if (isPackaged) return {}
  const exportDir = absolute(env['TASKTRACKER_EXPORT_DIR'])
  const userDataDir = absolute(env['TASKTRACKER_USER_DATA'])
  return { ...(exportDir && { exportDir }), ...(userDataDir && { userDataDir }) }
}
