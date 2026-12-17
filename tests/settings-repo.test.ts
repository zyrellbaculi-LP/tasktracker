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

const PNG = 'data:image/png;base64,iVBORw0KGgo='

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
    ['profile.avatar', 'data:image/jpeg;base64,abc'],
    ['profile.avatar', 'https://example.com/me.png'],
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
})
