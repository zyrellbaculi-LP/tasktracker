/**
 * Profile and settings (PLAN section 5). Values are stored JSON-encoded, one row per
 * key. Anything missing, unreadable or invalid reads back as its default.
 */
import type Database from 'better-sqlite3'
import { DEFAULT_SETTINGS, type SettingKey, type Settings } from '@shared/types'
import { isSettingKey, settingSchemas } from '../schemas'

export interface SettingsRepo {
  getAll(): Settings
  /** Validates, saves and returns the stored (normalised) value. Throws on invalid input. */
  set<K extends SettingKey>(key: K, value: Settings[K]): Settings[K]
  /** Validates and saves several values in one transaction: all of them or none. */
  setMany(values: Partial<Settings>): Partial<Settings>
}

export function createSettingsRepo(db: Database.Database): SettingsRepo {
  const selectAll = db.prepare<[], { key: string; value: string }>('SELECT key, value FROM settings')
  const upsert = db.prepare<[string, string]>(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  )

  const readStored = (key: SettingKey, raw: string): unknown => {
    try {
      const parsed = settingSchemas[key].safeParse(JSON.parse(raw))
      return parsed.success ? parsed.data : DEFAULT_SETTINGS[key]
    } catch {
      return DEFAULT_SETTINGS[key]
    }
  }

  const validate = <K extends SettingKey>(key: K, value: unknown): Settings[K] => {
    if (!isSettingKey(key)) throw new Error(`Unknown setting: ${String(key)}`)
    return settingSchemas[key].parse(value) as Settings[K]
  }

  const saveAll = db.transaction((entries: readonly (readonly [string, unknown])[]) => {
    for (const [key, value] of entries) upsert.run(key, JSON.stringify(value))
  })

  return {
    getAll() {
      const settings: Record<string, unknown> = { ...DEFAULT_SETTINGS }
      for (const { key, value } of selectAll.all()) {
        if (isSettingKey(key)) settings[key] = readStored(key, value)
      }
      return settings as unknown as Settings
    },

    set(key, value) {
      const clean = validate(key, value)
      upsert.run(key, JSON.stringify(clean))
      return clean
    },

    setMany(values) {
      const clean = Object.entries(values).map(([key, value]) => [key, validate(key as SettingKey, value)] as const)
      saveAll(clean)
      return Object.fromEntries(clean) as Partial<Settings>
    }
  }
}
