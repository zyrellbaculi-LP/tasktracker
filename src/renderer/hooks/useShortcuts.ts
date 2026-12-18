import { useEffect } from 'react'
import { SCREENS, type Screen } from '../app/tabs'

const onlyCtrl = (event: KeyboardEvent) => event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey

/**
 * App-wide shortcuts (PLAN 7.1 and 10): Ctrl+1 / Ctrl+2 / Ctrl+3 open Today, History and Account, and
 * Ctrl+N asks for a new task. Other modifier combinations are ignored.
 */
export function useAppShortcuts(onTabChange: (screen: Screen) => void, onNewTask: () => void): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!onlyCtrl(event)) return
      if (event.key.toLowerCase() === 'n') {
        event.preventDefault()
        onNewTask()
        return
      }
      const target = SCREENS[['1', '2', '3'].indexOf(event.key)]
      if (!target) return
      event.preventDefault()
      onTabChange(target)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onTabChange, onNewTask])
}
