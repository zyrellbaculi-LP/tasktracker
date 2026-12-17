import { useEffect } from 'react'
import { TABS, type Tab } from '../app/tabs'

/** Ctrl+1 / Ctrl+2 / Ctrl+3 switch tabs (PLAN 7.1 and 10). Other modifiers are ignored. */
export function useTabShortcuts(onTabChange: (tab: Tab) => void): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return
      const index = ['1', '2', '3'].indexOf(event.key)
      const target = TABS[index]
      if (!target) return
      event.preventDefault()
      onTabChange(target.id)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onTabChange])
}
