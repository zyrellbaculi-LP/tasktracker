import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../src/main/db'
import { registerIpc, type IpcDeps, type IpcRegistrar } from '../src/main/ipc'
import { createSettingsRepo } from '../src/main/repo/settings'
import { createTaskRepo } from '../src/main/repo/tasks'
import { CHANNELS } from '@shared/ipc'
import type { Task } from '@shared/types'

type Handler = (event: unknown, ...args: unknown[]) => unknown

let handlers: Map<string, Handler>
let appliedThemes: string[]
let changed: [string, unknown][]
let clock: Date
let deps: IpcDeps
let dataCalls: unknown[][]
let onboardingDone: number
let pickedImage: string | null

/** Calls a registered handler the way ipcRenderer.invoke would. */
const invoke = (channel: string, ...args: unknown[]) => {
  const handler = handlers.get(channel)
  if (!handler) throw new Error(`No handler for ${channel}`)
  return handler({}, ...args)
}

const valid = { taskName: 'Storyboard revisions', type: 'course', title: 'Module 3', notes: '' }

beforeEach(() => {
  handlers = new Map()
  appliedThemes = []
  changed = []
  const registrar: IpcRegistrar = {
    handle: (channel, handler) => {
      handlers.set(channel, handler as Handler)
    }
  }
  const db = openDatabase(':memory:')
  clock = new Date(2026, 11, 17, 9, 42)
  dataCalls = []
  onboardingDone = 0
  pickedImage = 'data:image/jpeg;base64,/9j/'
  const record =
    <T,>(name: string, result: T) =>
    async (...args: unknown[]) => {
      dataCalls.push([name, ...args])
      return result
    }
  deps = {
    tasks: createTaskRepo(db, () => clock),
    settings: createSettingsRepo(db),
    applyWindowTheme: (themeClass) => appliedThemes.push(themeClass),
    onSettingChanged: (key, value) => changed.push([key, value]),
    dataPath: () => '%AppData%\\TaskTracker\\tasktracker.db',
    now: () => clock,
    onOnboardingComplete: () => {
      onboardingDone += 1
    },
    profile: { pickImage: async () => pickedImage },
    data: {
      backup: record('backup', 'C:\\b.db'),
      restore: record('restore', true),
      exportWeekXlsx: record('exportWeekXlsx', 'C:\\w.xlsx'),
      exportWeekPdf: record('exportWeekPdf', 'C:\\w.pdf'),
      exportAllXlsx: record('exportAllXlsx', 'C:\\a.xlsx'),
      showInFolder: (path: string) => {
        dataCalls.push(['showInFolder', path])
        return path === 'C:\\w.xlsx'
      }
    }
  }
  registerIpc(registrar, deps)
})

describe('registerIpc', () => {
  it('registers a handler for every channel', () => {
    expect([...handlers.keys()].sort()).toEqual(Object.values(CHANNELS).sort())
  })
})

describe('tasks:create', () => {
  it('saves a valid task and returns it', () => {
    const task = invoke(CHANNELS.tasksCreate, valid) as Task
    expect(task).toMatchObject({ ...valid, date: '2026-12-17', time: '09:42' })
    expect(invoke(CHANNELS.tasksByDate, '2026-12-17')).toEqual([task])
  })

  it.each([
    ['a missing task name', { ...valid, taskName: undefined }],
    ['a blank task name', { ...valid, taskName: '   ' }],
    ['a task name over 200 characters', { ...valid, taskName: 'x'.repeat(201) }],
    ['an unknown type', { ...valid, type: 'video' }],
    ['a title over 200 characters', { ...valid, title: 'x'.repeat(201) }],
    ['notes over 2000 characters', { ...valid, notes: 'x'.repeat(2001) }],
    ['extra fields', { ...valid, date: '2020-01-01' }],
    ['a non-object', 'Storyboard revisions']
  ])('rejects %s', (_label, input) => {
    expect(() => invoke(CHANNELS.tasksCreate, input)).toThrow(/invalid input/i)
    expect(invoke(CHANNELS.tasksByDate, '2026-12-17')).toEqual([])
  })
})

describe('tasks:update', () => {
  it('moves a task to another day', () => {
    const task = invoke(CHANNELS.tasksCreate, valid) as Task
    expect(invoke(CHANNELS.tasksUpdate, task.id, { date: '2026-12-28' })).toMatchObject({
      date: '2026-12-28',
      weekKey: '2026-W53'
    })
  })

  it.each([
    ['a string id', '1', { taskName: 'x' }],
    ['a negative id', -1, { taskName: 'x' }],
    ['a date that does not exist', 1, { date: '2026-02-30' }],
    ['an unknown field', 1, { deletedAt: null }],
    ['a blank task name', 1, { taskName: ' ' }]
  ])('rejects %s', (_label, id, patch) => {
    invoke(CHANNELS.tasksCreate, valid)
    expect(() => invoke(CHANNELS.tasksUpdate, id, patch)).toThrow(/invalid input/i)
  })
})

describe('remove and restore', () => {
  it('round-trips through soft delete', () => {
    const task = invoke(CHANNELS.tasksCreate, valid) as Task
    invoke(CHANNELS.tasksRemove, task.id)
    expect(invoke(CHANNELS.tasksByDate, '2026-12-17')).toEqual([])
    expect(invoke(CHANNELS.tasksRestore, task.id)).toEqual(task)
  })

  it('rejects a non-integer id', () => {
    expect(() => invoke(CHANNELS.tasksRemove, 1.5)).toThrow(/invalid input/i)
  })
})

describe('queries', () => {
  it('rejects malformed dates', () => {
    expect(() => invoke(CHANNELS.tasksByDate, '17/12/2026')).toThrow(/invalid input/i)
    expect(() => invoke(CHANNELS.tasksCountsByDate, '2026-12-01', 'soon')).toThrow(/invalid input/i)
  })

  it('rejects a range that ends before it starts', () => {
    expect(() => invoke(CHANNELS.tasksByRange, '2026-12-20', '2026-12-14')).toThrow(/invalid input/i)
  })

  it('returns counts and suggestions for valid input', () => {
    invoke(CHANNELS.tasksCreate, valid)
    expect(invoke(CHANNELS.tasksCountsByDate, '2026-12-14', '2026-12-20')).toEqual({
      '2026-12-17': { course: 1, assignment: 0 }
    })
    expect(invoke(CHANNELS.tasksTitleSuggestions, 'mod', 'course')).toEqual(['Module 3'])
    expect(invoke(CHANNELS.tasksTitleSuggestions, 'mod')).toEqual(['Module 3'])
  })

  it('rejects bad suggestion input', () => {
    expect(() => invoke(CHANNELS.tasksTitleSuggestions, 42)).toThrow(/invalid input/i)
    expect(() => invoke(CHANNELS.tasksTitleSuggestions, 'mod', 'video')).toThrow(/invalid input/i)
  })
})

describe('settings', () => {
  it('sets and reads back a value', () => {
    invoke(CHANNELS.settingsSet, 'theme.palette', 'synth')
    expect(invoke(CHANNELS.settingsGetAll)).toMatchObject({ 'theme.palette': 'synth' })
  })

  it('rejects an unknown key or a bad value', () => {
    expect(() => invoke(CHANNELS.settingsSet, '__proto__', {})).toThrow(/invalid input/i)
    expect(() => invoke(CHANNELS.settingsSet, 'theme.palette', 'neon')).toThrow(/invalid input/i)
  })
})

describe('system:setTitleBarTheme', () => {
  it('applies a known theme class to the window', () => {
    invoke(CHANNELS.systemSetTitleBarTheme, 'kyoto-l')
    expect(appliedThemes).toEqual(['kyoto-l'])
  })

  it('rejects anything that is not a theme class', () => {
    expect(() => invoke(CHANNELS.systemSetTitleBarTheme, '#ff0000')).toThrow(/invalid input/i)
    expect(appliedThemes).toEqual([])
  })
})

describe('setting side effects', () => {
  it('reports each stored change to the main process, with the normalised value', () => {
    invoke(CHANNELS.settingsSet, 'behaviour.launchAtStartup', true)
    invoke(CHANNELS.settingsSet, 'profile.username', '  Zyzy  ')
    expect(changed).toEqual([
      ['behaviour.launchAtStartup', true],
      ['profile.username', 'Zyzy']
    ])
  })

  it('reports nothing for a rejected value', () => {
    expect(() => invoke(CHANNELS.settingsSet, 'behaviour.launchAtStartup', 'yes')).toThrow(/invalid input/i)
    expect(changed).toEqual([])
  })
})

describe('system:dataPath', () => {
  it('returns where the database lives', () => {
    expect(invoke(CHANNELS.systemDataPath)).toBe('%AppData%\\TaskTracker\\tasktracker.db')
  })

  it('takes no arguments', () => {
    expect(() => invoke(CHANNELS.systemDataPath, 'x')).toThrow(/invalid input/i)
  })
})

describe('data tools', () => {
  it('pass through to the data service', async () => {
    expect(await invoke(CHANNELS.dataBackup)).toBe('C:\\b.db')
    expect(await invoke(CHANNELS.dataRestore)).toBe(true)
    expect(await invoke(CHANNELS.dataExportWeekXlsx, '2026-W51')).toBe('C:\\w.xlsx')
    expect(await invoke(CHANNELS.dataExportWeekPdf, '2026-W53')).toBe('C:\\w.pdf')
    expect(await invoke(CHANNELS.dataExportAllXlsx)).toBe('C:\\a.xlsx')
    expect(invoke(CHANNELS.dataShowInFolder, 'C:\\w.xlsx')).toBe(true)
    expect(dataCalls).toEqual([
      ['backup'],
      ['restore'],
      ['exportWeekXlsx', '2026-W51'],
      ['exportWeekPdf', '2026-W53'],
      ['exportAllXlsx'],
      ['showInFolder', 'C:\\w.xlsx']
    ])
  })

  it('reject a week that does not exist', () => {
    for (const bad of ['2026-51', '2026-W5', '2027-W53', '2026-W00', 'W51', 51]) {
      expect(() => invoke(CHANNELS.dataExportWeekXlsx, bad)).toThrow(/invalid input/i)
      expect(() => invoke(CHANNELS.dataExportWeekPdf, bad)).toThrow(/invalid input/i)
    }
    expect(dataCalls).toEqual([])
  })

  it('take no extra arguments', () => {
    expect(() => invoke(CHANNELS.dataBackup, 'C:\\anywhere.db')).toThrow(/invalid input/i)
    expect(() => invoke(CHANNELS.dataShowInFolder, 42)).toThrow(/invalid input/i)
  })
})

describe('after a restore swaps the database', () => {
  it('handlers use the repositories the deps hold now', () => {
    const fresh = openDatabase(':memory:')
    deps.tasks = createTaskRepo(fresh, () => clock)
    invoke(CHANNELS.tasksCreate, valid)
    expect(fresh.prepare('SELECT count(*) FROM tasks').pluck().get()).toBe(1)
  })
})

describe('onboarding', () => {
  const panda = { kind: 'animal', id: 'panda' }

  it('is needed on a fresh database', () => {
    expect(invoke(CHANNELS.onboardingStatus)).toEqual({ needed: true })
  })

  it('saves the profile, stamps completion and reports it', () => {
    expect(invoke(CHANNELS.onboardingComplete, { username: '  Zyzy\u0007 ', avatar: panda })).toBeUndefined()
    expect(invoke(CHANNELS.settingsGetAll)).toMatchObject({
      'profile.username': 'Zyzy',
      'profile.avatar': panda,
      'onboarding.completedAt': clock.toISOString()
    })
    expect(invoke(CHANNELS.onboardingStatus)).toEqual({ needed: false })
    expect(onboardingDone).toBe(1)
  })

  it('accepts no picture', () => {
    invoke(CHANNELS.onboardingComplete, { username: 'Zyzy', avatar: null })
    expect(invoke(CHANNELS.settingsGetAll)).toMatchObject({ 'profile.avatar': null })
  })

  it.each([
    ['an empty name', { username: '   ', avatar: null }],
    ['a name over 40 characters', { username: 'x'.repeat(41), avatar: null }],
    ['a missing avatar', { username: 'Zyzy' }],
    ['a JPEG avatar', { username: 'Zyzy', avatar: { kind: 'image', dataUrl: 'data:image/jpeg;base64,a' } }],
    ['extra fields', { username: 'Zyzy', avatar: null, admin: true }]
  ])('rejects %s and saves nothing', (_label, input) => {
    expect(() => invoke(CHANNELS.onboardingComplete, input)).toThrow(/invalid input/i)
    expect(invoke(CHANNELS.onboardingStatus)).toEqual({ needed: true })
    expect(onboardingDone).toBe(0)
  })

  it('is needed again if the name is somehow missing', () => {
    invoke(CHANNELS.onboardingComplete, { username: 'Zyzy', avatar: null })
    deps.settings = createSettingsRepo(openDatabase(':memory:'))
    expect(invoke(CHANNELS.onboardingStatus)).toEqual({ needed: true })
  })

  it('cannot be marked done through settings:set', () => {
    expect(() => invoke(CHANNELS.settingsSet, 'onboarding.completedAt', clock.toISOString())).toThrow(
      /invalid input/i
    )
  })
})

describe('profile:pickImage', () => {
  it('returns the picked file as a data URL', async () => {
    await expect(invoke(CHANNELS.profilePickImage)).resolves.toBe(pickedImage)
  })

  it('returns null when the dialog is cancelled', async () => {
    pickedImage = null
    await expect(invoke(CHANNELS.profilePickImage)).resolves.toBeNull()
  })
})
