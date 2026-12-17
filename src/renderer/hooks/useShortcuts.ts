import { useEffect } from 'react'
import { TABS, type Tab } from '../app/tabs'

const onlyCtrl = (event: KeyboardEvent) => event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey

/**
 * App-wide shortcuts (PLAN 7.1 and 10): Ctrl+1 / Ctrl+2 / Ctrl+3 switch tabs and
 * Ctrl+N asks for a new task. Other modifier combinations are ignored.
 */
export function useAppShortcuts(onTabChange: (tab: Tab) => void, onNewTask: () => void): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!onlyCtrl(event)) return
      if (event.key.toLowerCase() === 'n') {
        event.preventDefault()
        onNewTask()
        return
      }
      const target = TABS[['1', '2', '3'].indexOf(event.key)]
      if (!target) return
      event.preventDefault()
      onTabChange(target.id)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onTabChange, onNewTask])
}
