/**
 * Profile and settings for the renderer (PLAN section 5). Loads them once, then
 * every change shows immediately and is saved through window.api; if the save
 * fails the change is rolled back and the error rethrown.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { SettingKey, Settings } from '@shared/types'

interface SettingsContextValue {
  settings: Settings
  update<K extends SettingKey>(key: K, value: Settings[K]): Promise<void>
  /** Reads everything again, after the main process changed several values (onboarding). */
  reload(): Promise<void>
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    window.api.settings.getAll().then(
      (loaded) => {
        if (alive) setSettings(loaded)
      },
      (error: unknown) => {
        if (alive) setLoadError(error instanceof Error ? error.message : String(error))
      }
    )
    return () => {
      alive = false
    }
  }, [])

  const update = useCallback(
    async <K extends SettingKey>(key: K, value: Settings[K]) => {
      if (!settings) throw new Error('Settings are not loaded yet')
      const before = settings[key]
      // Functional updates, so overlapping changes to other keys are kept.
      const commit = (v: Settings[K]) => setSettings((current) => current && { ...current, [key]: v })
      commit(value)
      try {
        commit(await window.api.settings.set(key, value))
      } catch (error) {
        commit(before)
        throw error
      }
    },
    [settings]
  )

  const reload = useCallback(async () => {
    setSettings(await window.api.settings.getAll())
  }, [])

  const value = useMemo(() => (settings ? { settings, update, reload } : null), [settings, update, reload])

  if (loadError) {
    return (
      <p role="alert" className="p-7 text-er">
        TaskTracker couldn’t load its settings: {loadError}
      </p>
    )
  }
  if (!value) return null
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings(): SettingsContextValue {
  const value = useContext(SettingsContext)
  if (!value) throw new Error('useSettings must be used inside <SettingsProvider>')
  return value
}
