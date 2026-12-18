import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import readXlsxFile from 'read-excel-file/node'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDataService, type DataServiceDeps } from '../src/main/data'
import { DataStore, inspectBackup } from '../src/main/store'

let dir: string
let store: DataStore
let deps: DataServiceDeps & {
  savePaths: (string | null)[]
  openPaths: (string | null)[]
  confirmAnswers: boolean[]
}

const now = () => new Date(2026, 11, 17, 9, 42)

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'tt-data-'))
  store = new DataStore(join(dir, 'tasktracker.db'), { now })
  const d = {
    savePaths: [] as (string | null)[],
    openPaths: [] as (string | null)[],
    confirmAnswers: [] as boolean[],
    store,
    now,
    pickSavePath: vi.fn(async () => d.savePaths.shift() ?? null),
    pickOpenPath: vi.fn(async () => d.openPaths.shift() ?? null),
    confirmRestore: vi.fn(async () => d.confirmAnswers.shift() ?? false),
    renderPdf: vi.fn(async (html: string) => new TextEncoder().encode(`%PDF-fake ${html.length}`)),
    afterRestore: vi.fn(),
    reveal: vi.fn()
  }
  deps = d
})
afterEach(() => {
  store.close()
  rmSync(dir, { recursive: true, force: true })
})

const task = (taskName: string) => ({ taskName, type: 'course' as const, title: '', notes: '' })

describe('backup', () => {
  it('suggests a dated name and writes a valid backup where chosen', async () => {
    store.tasks.create(task('One'))
    const target = join(dir, 'mine.db')
    deps.savePaths.push(target)
    const service = createDataService(deps)

    expect(await service.backup()).toBe(target)
    expect(deps.pickSavePath).toHaveBeenCalledWith('TaskTracker-backup-2026-12-17.db', { name: 'TaskTracker backup', extensions: ['db'] })
    expect(inspectBackup(target).taskCount).toBe(1)
  })

  it('returns null when the dialog is cancelled', async () => {
    expect(await createDataService(deps).backup()).toBeNull()
  })
})

describe('restore', () => {
  async function makeBackup(name: string) {
    store.tasks.create(task(name))
    const file = join(dir, `${name}.db`)
    await store.backupTo(file)
    return file
  }

  it('asks first, showing what the backup holds, then restores and reloads', async () => {
    const file = await makeBackup('From backup')
    store.tasks.create(task('Newer'))
    deps.openPaths.push(file)
    deps.confirmAnswers.push(true)

    expect(await createDataService(deps).restore()).toBe(true)
    expect(deps.confirmRestore).toHaveBeenCalledWith({ file, taskCount: 1 })
    expect(store.tasks.byRange('0001-01-01', '9999-12-31').map((t) => t.taskName)).toEqual(['From backup'])
    expect(deps.afterRestore).toHaveBeenCalledOnce()
  })

  it('changes nothing when the user says no', async () => {
    const file = await makeBackup('From backup')
    store.tasks.create(task('Newer'))
    deps.openPaths.push(file)
    deps.confirmAnswers.push(false)

    expect(await createDataService(deps).restore()).toBe(false)
    expect(store.tasks.byRange('0001-01-01', '9999-12-31')).toHaveLength(2)
    expect(deps.afterRestore).not.toHaveBeenCalled()
  })

  it('refuses a bad file before asking', async () => {
    const bad = join(dir, 'bad.db')
    writeFileSync(bad, 'nope')
    deps.openPaths.push(bad)
    await expect(createDataService(deps).restore()).rejects.toThrow('This file isn’t a TaskTracker backup.')
    expect(deps.confirmRestore).not.toHaveBeenCalled()
  })

  it('returns false when no file is chosen', async () => {
    expect(await createDataService(deps).restore()).toBe(false)
  })
})

describe('exports', () => {
  beforeEach(() => {
    store.tasks.create(task('This week'))
  })

  it('exports the week as .xlsx with a week-named default', async () => {
    const target = join(dir, 'week.xlsx')
    deps.savePaths.push(target)
    expect(await createDataService(deps).exportWeekXlsx('2026-W51')).toBe(target)
    expect(deps.pickSavePath).toHaveBeenCalledWith('TaskTracker_2026-W51.xlsx', { name: 'Excel workbook', extensions: ['xlsx'] })
    const [week] = await readXlsxFile(readFileSync(target))
    expect(week!.data[1]![3]).toBe('This week')
  })

  it('exports the week as a PDF', async () => {
    const target = join(dir, 'week.pdf')
    deps.savePaths.push(target)
    expect(await createDataService(deps).exportWeekPdf('2026-W51')).toBe(target)
    expect(deps.pickSavePath).toHaveBeenCalledWith('TaskTracker_2026-W51.pdf', { name: 'PDF document', extensions: ['pdf'] })
    expect(deps.renderPdf).toHaveBeenCalledWith(expect.stringContaining('This week'))
    expect(readFileSync(target, 'utf8')).toMatch(/^%PDF-fake/)
  })

  it('puts the user\'s name and avatar on the PDF report', async () => {
    store.settings.setMany({ 'profile.username': 'Zyzy', 'profile.avatar': { kind: 'animal', id: 'fox' } })
    deps.savePaths.push(join(dir, 'week.pdf'))
    await createDataService(deps).exportWeekPdf('2026-W51')
    const html = vi.mocked(deps.renderPdf).mock.calls[0]![0]
    expect(html).toContain('Prepared by <b>Zyzy</b>')
    expect(html).toMatch(/<img class="avatar" src="data:image\/svg\+xml;base64,/)
  })

  it('exports everything as .xlsx', async () => {
    const target = join(dir, 'all.xlsx')
    deps.savePaths.push(target)
    expect(await createDataService(deps).exportAllXlsx()).toBe(target)
    expect(deps.pickSavePath).toHaveBeenCalledWith('TaskTracker_all_2026-12-17.xlsx', { name: 'Excel workbook', extensions: ['xlsx'] })
    expect(existsSync(target)).toBe(true)
  })

  it('writes nothing when the dialog is cancelled', async () => {
    expect(await createDataService(deps).exportWeekXlsx('2026-W51')).toBeNull()
    expect(deps.renderPdf).not.toHaveBeenCalled()
  })
})

describe('showInFolder', () => {
  it('only reveals files this app just wrote', async () => {
    const target = join(dir, 'week.xlsx')
    deps.savePaths.push(target)
    const service = createDataService(deps)
    await service.exportWeekXlsx('2026-W51')

    expect(service.showInFolder(target)).toBe(true)
    expect(deps.reveal).toHaveBeenCalledWith(target)
    expect(service.showInFolder('C:\\Windows\\System32\\calc.exe')).toBe(false)
    expect(deps.reveal).toHaveBeenCalledTimes(1)
  })
})
