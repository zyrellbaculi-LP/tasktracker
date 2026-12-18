/**
 * The user's profile: username rules and the tagged avatar type (Phase 11, section 3).
 * Shared so the main process validates with exactly the rules the renderer checks.
 */
import type { Settings } from './types'

/** The five bundled animal avatars, in picker order. */
export const ANIMALS = [
  { id: 'cat', label: 'Cat' },
  { id: 'shiba', label: 'Shiba' },
  { id: 'panda', label: 'Panda' },
  { id: 'fox', label: 'Fox' },
  { id: 'bunny', label: 'Bunny' }
] as const

export type AnimalId = (typeof ANIMALS)[number]['id']

export type Avatar =
  | { kind: 'animal'; id: AnimalId }
  /** A 256x256 PNG data URL (the cropped circle). */
  | { kind: 'image'; dataUrl: string }
  /** No picture: show the initial. */
  | null

export const USERNAME_MAX = 40
export const PNG_DATA_URL_PREFIX = 'data:image/png;base64,'
/** 1 MB of data URL; a 256x256 PNG is far smaller. */
export const AVATAR_DATAURL_MAX = 1_000_000

const ANIMAL_IDS: ReadonlySet<string> = new Set(ANIMALS.map((a) => a.id))

/** Removes control characters anywhere in the name, then surrounding whitespace. */
export const cleanUsername = (raw: string): string => raw.replace(/\p{Cc}/gu, '').trim()

/** True when the cleaned name is 1 to 40 characters. */
export const isValidUsername = (raw: string): boolean => {
  const length = [...cleanUsername(raw)].length
  return length >= 1 && length <= USERNAME_MAX
}

export const isAnimalId = (value: unknown): value is AnimalId =>
  typeof value === 'string' && ANIMAL_IDS.has(value)

export const animalLabel = (id: AnimalId): string => ANIMALS.find((a) => a.id === id)?.label ?? id

const hasExactKeys = (value: object, keys: readonly string[]) => {
  const own = Object.keys(value)
  return own.length === keys.length && keys.every((key) => own.includes(key))
}

/** A strict guard: exact keys, a known animal, or a PNG data URL within the size cap. */
export const isAvatar = (value: unknown): value is Avatar => {
  if (value === null) return true
  if (typeof value !== 'object' || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  if (record.kind === 'animal') return hasExactKeys(record, ['kind', 'id']) && isAnimalId(record.id)
  if (record.kind === 'image') {
    return (
      hasExactKeys(record, ['kind', 'dataUrl']) &&
      typeof record.dataUrl === 'string' &&
      record.dataUrl.startsWith(PNG_DATA_URL_PREFIX) &&
      record.dataUrl.length <= AVATAR_DATAURL_MAX
    )
  }
  return false
}

/** First-run setup shows until a name is saved and setup is marked done. */
export const needsOnboarding = (settings: Pick<Settings, 'profile.username' | 'onboarding.completedAt'>): boolean =>
  settings['onboarding.completedAt'] === null || settings['profile.username'] === ''

/** What a screen reader hears for an avatar, e.g. "Panda avatar". */
export const describeAvatar = (avatar: Avatar, name: string): string => {
  if (avatar === null) return `Initial ${initialOf(name)}`
  return avatar.kind === 'animal' ? `${animalLabel(avatar.id)} avatar` : 'Profile picture'
}

/** The first letter of the name, upper-cased; "U" when there's no name yet. */
export const initialOf = (name: string): string => [...name.trim()][0]?.toUpperCase() ?? 'U'
