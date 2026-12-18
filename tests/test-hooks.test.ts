import { describe, expect, it } from 'vitest'
import { testOverrides } from '../src/main/testHooks'

describe('testOverrides', () => {
  const env = { TASKTRACKER_EXPORT_DIR: 'C:\\tmp\\exports', TASKTRACKER_USER_DATA: 'C:\\tmp\\data' }

  it('reads the export and data folders in development', () => {
    expect(testOverrides(env, false)).toEqual({ exportDir: 'C:\\tmp\\exports', userDataDir: 'C:\\tmp\\data' })
  })

  it('ignores both in the installed app', () => {
    expect(testOverrides(env, true)).toEqual({})
  })

  it('ignores unset, blank and relative paths', () => {
    expect(testOverrides({}, false)).toEqual({})
    expect(testOverrides({ TASKTRACKER_EXPORT_DIR: '  ', TASKTRACKER_USER_DATA: 'data' }, false)).toEqual({})
  })
})
