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

  return {
    getAll() {
      const settings: Record<string, unknown> = { ...DEFAULT_SETTINGS }
      for (const { key, value } of selectAll.all()) {
        if (isSettingKey(key)) settings[key] = readStored(key, value)
      }
      return settings as unknown as Settings
    },

    set(key, value) {
      if (!isSettingKey(key)) throw new Error(`Unknown setting: ${String(key)}`)
      const clean = settingSchemas[key].parse(value) as Settings[typeof key]
      upsert.run(key, JSON.stringify(clean))
      return clean
    }
  }
}
