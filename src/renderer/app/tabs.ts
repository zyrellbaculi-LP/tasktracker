/** The header's tabs (PLAN 7.1), in order. Account opens from the avatar pill instead. */
export const TABS = [
  { id: 'today', label: 'Today' },
  { id: 'history', label: 'History' }
] as const

export type Tab = (typeof TABS)[number]['id']
/** Every screen: the two tabs, plus Account. */
export type Screen = Tab | 'account'
/** Ctrl+1 / Ctrl+2 / Ctrl+3 follow this order. */
export const SCREENS: readonly Screen[] = ['today', 'history', 'account']

export const isTab = (screen: Screen): screen is Tab => TABS.some((tab) => tab.id === screen)
export const tabId = (tab: Tab) => `tab-${tab}`
export const panelId = (tab: Tab) => `panel-${tab}`
