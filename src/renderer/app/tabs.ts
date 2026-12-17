/** The three screens (PLAN 7.1), in header order. Ctrl+1/2/3 follow this order. */
export const TABS = [
  { id: 'today', label: 'Today' },
  { id: 'history', label: 'History' },
  { id: 'account', label: 'Account' }
] as const

export type Tab = (typeof TABS)[number]['id']

export const tabId = (tab: Tab) => `tab-${tab}`
export const panelId = (tab: Tab) => `panel-${tab}`
