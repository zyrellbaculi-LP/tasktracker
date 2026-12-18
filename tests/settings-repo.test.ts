import type Database from 'better-sqlite3'
import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../src/main/db'
import { createSettingsRepo, type SettingsRepo } from '../src/main/repo/settings'
import { DEFAULT_SETTINGS } from '@shared/types'

let db: Database.Database
let repo: SettingsRepo

beforeEach(() => {
  db = openDatabase(':memory:')
  repo = createSettingsRepo(db)
})

const PNG = { kind: 'image', dataUrl: 'data:image/png;base64,iVBORw0KGgo=' } as const

describe('settings', () => {
  it('returns the defaults on a fresh database', () => {
    expect(repo.getAll()).toEqual(DEFAULT_SETTINGS)
  })

  it('saves a value so a new repo on the same database reads it back', () => {
    repo.set('theme.palette', 'kyoto')
    repo.set('behaviour.animations', false)
    repo.set('profile.avatar', PNG)
    expect(createSettingsRepo(db).getAll()).toMatchObject({
      'theme.palette': 'kyoto',
      'behaviour.animations': false,
      'profile.avatar': PNG
    })
  })

  it('trims the username and returns the stored value', () => {
    expect(repo.set('profile.username', '  Zyzy  ')).toBe('Zyzy')
    expect(repo.getAll()['profile.username']).toBe('Zyzy')
  })

  it('can clear the avatar back to null', () => {
    repo.set('profile.avatar', PNG)
    repo.set('profile.avatar', null)
    expect(repo.getAll()['profile.avatar']).toBeNull()
  })

  it.each([
    ['profile.username', ''],
    ['profile.username', '   '],
    ['profile.username', 'x'.repeat(41)],
    ['profile.username', '\u0000\u0007'],
    ['profile.avatar', 'data:image/png;base64,abc'],
    ['profile.avatar', { kind: 'image', dataUrl: 'data:image/jpeg;base64,abc' }],
    ['profile.avatar', { kind: 'animal', id: 'dog' }],
    ['onboarding.completedAt', 'yesterday'],
    ['theme.palette', 'neon'],
    ['theme.mode', 'auto'],
    ['behaviour.animations', 'yes'],
    ['behaviour.launchAtStartup', 1]
  ])('rejects %s = %j', (key, value) => {
    expect(() => repo.set(key as never, value as never)).toThrow()
    expect(repo.getAll()).toEqual(DEFAULT_SETTINGS)
  })

  it('rejects an unknown key', () => {
    expect(() => repo.set('profile.email' as never, 'a@b.c' as never)).toThrow(/unknown setting/i)
  })

  it('falls back to the default when a stored value is corrupt or invalid', () => {
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('theme.palette', '{not json')
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('theme.mode', JSON.stringify('purple'))
    expect(repo.getAll()).toMatchObject({ 'theme.palette': 'indigo', 'theme.mode': 'dark' })
  })

  it('starts with no username and onboarding not done', () => {
    expect(repo.getAll()).toMatchObject({ 'profile.username': '', 'onboarding.completedAt': null })
  })

  it('strips control characters from the username', () => {
    expect(repo.set('profile.username', ' Zy\u0000zy\n')).toBe('Zyzy')
  })

  it('saves an animal avatar', () => {
    repo.set('profile.avatar', { kind: 'animal', id: 'panda' })
    expect(createSettingsRepo(db).getAll()['profile.avatar']).toEqual({ kind: 'animal', id: 'panda' })
  })

  it('reads an old string avatar that missed the migration as no picture', () => {
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('profile.avatar', JSON.stringify(PNG.dataUrl))
    expect(repo.getAll()['profile.avatar']).toBeNull()
  })

  describe('setMany', () => {
    it('saves every value and returns the normalised ones', () => {
      const stored = repo.setMany({
        'profile.username': '  Zyzy ',
        'profile.avatar': { kind: 'animal', id: 'fox' },
        'onboarding.completedAt': '2026-12-18T09:00:00.000Z'
      })
      expect(stored['profile.username']).toBe('Zyzy')
      expect(createSettingsRepo(db).getAll()).toMatchObject({
        'profile.username': 'Zyzy',
        'profile.avatar': { kind: 'animal', id: 'fox' },
        'onboarding.completedAt': '2026-12-18T09:00:00.000Z'
      })
    })

    it('saves nothing when any value is invalid', () => {
      expect(() =>
        repo.setMany({ 'profile.username': 'Zyzy', 'profile.avatar': { kind: 'animal', id: 'dog' } as never })
      ).toThrow()
      expect(repo.getAll()).toEqual(DEFAULT_SETTINGS)
    })
  })
})
