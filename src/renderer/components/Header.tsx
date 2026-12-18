/**
 * App header (PLAN 7.1): logo + wordmark on the left; tabs with a sliding accent
 * underline, the light/dark button and the avatar pill on the right. 76px tall.
 */
import { motion } from 'framer-motion'
import { Moon, Sun } from 'lucide-react'
import type { MouseEvent } from 'react'
import { TABS, panelId, tabId, type Tab } from '../app/tabs'
import { useSettings } from '../hooks/useSettings'
import { useTheme } from '../theme/ThemeProvider'
import { Avatar } from './Avatar'
import { BlossomSvg } from '../theme/decor/Blossom'
import { LogoMark, Wordmark } from './Logo'

interface HeaderProps {
  tab: Tab
  onTabChange(tab: Tab): void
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
        <nav role="tablist" aria-label="Screens" className="flex items-center gap-8">
          {TABS.map(({ id, label }) => {
            const active = id === tab
            return (
              <button
                key={id}
                id={tabId(id)}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={panelId(id)}
                tabIndex={active ? 0 : -1}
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
          onClick={() => onTabChange('account')}
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.97 }}
          className="flex h-11 items-center gap-2 rounded-full border border-bd bg-sf py-1 pr-4 pl-1 transition-colors duration-200 hover:border-ac"
        >
          <Avatar name={username} src={settings['profile.avatar']} size={34} />
          <span className="max-w-40 truncate text-sm font-semibold text-tx">{username}</span>
        </motion.button>
      </div>
    </header>
  )
}
