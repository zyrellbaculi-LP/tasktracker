import { describe, expect, it } from 'vitest'
import {
  ANIMALS,
  AVATAR_DATAURL_MAX,
  USERNAME_MAX,
  cleanUsername,
  isAvatar,
  isValidUsername,
  needsOnboarding
} from '@shared/profile'

const PNG = 'data:image/png;base64,iVBORw0KGgo='

describe('cleanUsername', () => {
  it('trims surrounding whitespace', () => {
    expect(cleanUsername('  Zyzy  ')).toBe('Zyzy')
  })

  it('strips control characters, including ones inside the name', () => {
    expect(cleanUsername('Zy\u0000zy\u0007\n')).toBe('Zyzy')
    expect(cleanUsername('\tAna\u001f Maria\u007f')).toBe('Ana Maria')
  })

  it('keeps letters from any script and emoji', () => {
    expect(cleanUsername('Zoë 李 🦊')).toBe('Zoë 李 🦊')
  })
})

describe('isValidUsername', () => {
  it.each(['', '   ', '\n\t', '\u0000'])('rejects %j', (raw) => {
    expect(isValidUsername(raw)).toBe(false)
  })

  it('accepts 1 to 40 characters after cleaning', () => {
    expect(isValidUsername('Z')).toBe(true)
    expect(isValidUsername('x'.repeat(USERNAME_MAX))).toBe(true)
    expect(isValidUsername(`  ${'x'.repeat(USERNAME_MAX)}  `)).toBe(true)
  })

  it('rejects more than 40 characters', () => {
    expect(isValidUsername('x'.repeat(USERNAME_MAX + 1))).toBe(false)
  })
})

describe('isAvatar', () => {
  it('accepts null, each animal, and a PNG data URL', () => {
    expect(isAvatar(null)).toBe(true)
    for (const { id } of ANIMALS) expect(isAvatar({ kind: 'animal', id })).toBe(true)
    expect(isAvatar({ kind: 'image', dataUrl: PNG })).toBe(true)
  })

  it('lists the five animals in picker order', () => {
    expect(ANIMALS.map((a) => a.id)).toEqual(['cat', 'shiba', 'panda', 'fox', 'bunny'])
  })

  it.each([
    ['undefined', undefined],
    ['an old string avatar', PNG],
    ['an unknown animal', { kind: 'animal', id: 'dog' }],
    ['an animal without an id', { kind: 'animal' }],
    ['a JPEG data URL', { kind: 'image', dataUrl: 'data:image/jpeg;base64,abc' }],
    ['a web URL', { kind: 'image', dataUrl: 'https://example.com/me.png' }],
    ['an oversized image', { kind: 'image', dataUrl: PNG + 'A'.repeat(AVATAR_DATAURL_MAX) }],
    ['an unknown kind', { kind: 'emoji', id: 'cat' }],
    ['extra keys', { kind: 'animal', id: 'cat', colour: 'red' }],
    ['an array', ['animal', 'cat']]
  ])('rejects %s', (_label, value) => {
    expect(isAvatar(value)).toBe(false)
  })
})

describe('needsOnboarding', () => {
  it('is needed until both a name and the completion time are saved', () => {
    expect(needsOnboarding({ 'profile.username': '', 'onboarding.completedAt': null })).toBe(true)
    expect(needsOnboarding({ 'profile.username': 'Zyzy', 'onboarding.completedAt': null })).toBe(true)
    expect(needsOnboarding({ 'profile.username': '', 'onboarding.completedAt': '2026-12-18T09:00:00.000Z' })).toBe(true)
    expect(needsOnboarding({ 'profile.username': 'Zyzy', 'onboarding.completedAt': '2026-12-18T09:00:00.000Z' })).toBe(
      false
    )
  })
})
