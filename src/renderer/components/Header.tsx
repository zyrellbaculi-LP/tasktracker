/**
 * App header (PLAN 7.1): logo + wordmark on the left; the Today and History tabs
 * with a sliding accent underline, the light/dark button and the avatar pill on the
 * right. The pill opens Account. 76px tall. Arrow keys, Home and End move between tabs.
 */
import { motion } from 'framer-motion'
import { Moon, Sun } from 'lucide-react'
import type { KeyboardEvent, MouseEvent } from 'react'
import { TABS, isTab, panelId, tabId, type Screen } from '../app/tabs'
import { useSettings } from '../hooks/useSettings'
import { useTheme } from '../theme/ThemeProvider'
import { Avatar } from './Avatar'
import { BlossomSvg } from '../theme/decor/Blossom'
import { LogoMark, Wordmark } from './Logo'

interface HeaderProps {
  tab: Screen
  onTabChange(screen: Screen): void
}

/** Centre of the clicked element, where the theme reveal starts. */
const originOf = (event: MouseEvent<HTMLElement>) => {
  const rect = event.currentTarget.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

export function Header({ tab, onTabChange }: HeaderProps) {
  const { settings } = useSettings()
  const theme = useTheme()
  const username = settings['profile.username']

  const themeLabel = !theme.canToggle
    ? 'Light mode unavailable: Synthwave is dark only'
    : `Switch to ${theme.isDark ? 'light' : 'dark'} theme`

  // WAI-ARIA tabs: arrows (wrapping), Home and End move focus and open that tab.
  const onTabsKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    // Move from the focused tab (the selected one, unless focus is elsewhere).
    const focused = TABS.findIndex(({ id }) => tabId(id) === (event.target as HTMLElement).id)
    const current = focused >= 0 ? focused : TABS.findIndex(({ id }) => id === tab)
    const last = TABS.length - 1
    const next = { ArrowRight: current + 1 > last ? 0 : current + 1, ArrowLeft: current - 1 < 0 ? last : current - 1, Home: 0, End: last }[
      event.key
    ]
    const target = next === undefined ? undefined : TABS[next]
    if (!target) return
    event.preventDefault()
    onTabChange(target.id)
    document.getElementById(tabId(target.id))?.focus()
  }

  return (
    <header className="relative z-10 flex h-[76px] shrink-0 items-center justify-between border-b border-bd px-7">
      <div className="flex items-center gap-3">
        <LogoMark />
        <Wordmark />
      </div>

      {/* Kyoto: a blossom in the gap before the tabs, clear of their labels (PLAN 8.4). */}
      {theme.palette === 'kyoto' && (
        <div data-blossom="header" aria-hidden="true" className="pointer-events-none flex flex-1 justify-end self-start pt-1 pr-8 opacity-45">
          <BlossomSvg size={84} />
        </div>
      )}

      <div className="flex items-center gap-5">
        <nav role="tablist" aria-label="Screens" onKeyDown={onTabsKeyDown} className="flex items-center gap-8">
          {TABS.map(({ id, label }, index) => {
            const active = id === tab
            // On Account no tab is selected; keep the first one reachable with Tab.
            const tabbable = active || (!isTab(tab) && index === 0)
            return (
              <button
                key={id}
                id={tabId(id)}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={panelId(id)}
                tabIndex={tabbable ? 0 : -1}
                onClick={() => onTabChange(id)}
                className={`relative h-11 rounded-lg px-1 text-sm transition-colors duration-200 ${
                  active ? 'font-semibold text-tx' : 'text-mt hover:text-tx'
                }`}
              >
                {label}
                {active && (
                  <motion.span
                    layoutId="tab-underline"
                    aria-hidden="true"
                    className="gold absolute inset-x-0 bottom-1 h-[3px] rounded-full bg-ac"
                    transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                  />
                )}
              </button>
            )
          })}
        </nav>

        <span aria-hidden="true" className="h-8 w-px bg-bd" />

        <motion.button
          type="button"
          aria-label={themeLabel}
          title={themeLabel}
          disabled={!theme.canToggle}
          onClick={(event) => void theme.toggle(originOf(event))}
          whileHover={theme.canToggle ? { y: -1 } : undefined}
          whileTap={theme.canToggle ? { scale: 0.97 } : undefined}
          className="grid h-11 w-11 place-items-center rounded-xl border border-bd bg-sf text-tx transition-colors duration-200 hover:border-ac disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-bd"
        >
          {theme.isDark ? <Moon size={18} strokeWidth={2} /> : <Sun size={18} strokeWidth={2} />}
        </motion.button>

        <motion.button
          type="button"
          aria-label={`${username}, open Account`}
          aria-current={tab === 'account' ? 'page' : undefined}
          onClick={() => onTabChange('account')}
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.97 }}
          className={`flex h-11 items-center gap-2 rounded-full border bg-sf py-1 pr-4 pl-1 transition-colors duration-200 hover:border-ac ${
            tab === 'account' ? 'border-ac' : 'border-bd'
          }`}
        >
          <Avatar avatar={settings['profile.avatar']} name={username} size={34} decorative />
          <span className="max-w-40 truncate text-sm font-semibold text-tx">{username}</span>
        </motion.button>
      </div>
    </header>
  )
}
