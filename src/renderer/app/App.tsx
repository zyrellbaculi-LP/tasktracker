/**
 * App shell (PLAN 7): title bar, header, and the three screens. Settings and theme
 * providers wrap everything; tab switches crossfade and slide 12px (PLAN 9).
 */
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { useState, type ReactNode } from 'react'
import { Header } from '../components/Header'
import { TitleBar } from '../components/TitleBar'
import { AccountPage } from '../features/account/AccountPage'
import { HistoryPage } from '../features/history/HistoryPage'
import { TodayPage } from '../features/today/TodayPage'
import { useMotionPreference } from '../hooks/useMotionPreference'
import { SettingsProvider } from '../hooks/useSettings'
import { useTabShortcuts } from '../hooks/useShortcuts'
import { ThemeProvider } from '../theme/ThemeProvider'
import { panelId, tabId, type Tab } from './tabs'

const EASE = [0.2, 0.8, 0.2, 1] as const

const PAGES: Record<Tab, () => ReactNode> = {
  today: () => <TodayPage />,
  history: () => <HistoryPage />,
  account: () => <AccountPage />
}

function Shell() {
  const [tab, setTab] = useState<Tab>('today')
  const reduced = useMotionPreference()
  useTabShortcuts(setTab)

  return (
    // Reduced motion (Windows setting or Settings → Animations): no movement anywhere.
    <MotionConfig reducedMotion={reduced ? 'always' : 'never'} transition={{ ease: EASE, duration: 0.2 }}>
      <div className="flex h-full flex-col bg-bg text-tx">
        <TitleBar />
        <Header tab={tab} onTabChange={setTab} />
        <main className="relative min-h-0 flex-1">
          {/* initial={false}: the first screen is never hidden waiting for an animation. */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.section
              key={tab}
              id={panelId(tab)}
              role="tabpanel"
              aria-labelledby={tabId(tab)}
              className="absolute inset-0 overflow-auto"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={reduced ? { duration: 0 } : { duration: 0.25, ease: EASE }}
            >
              {PAGES[tab]()}
            </motion.section>
          </AnimatePresence>
        </main>
      </div>
    </MotionConfig>
  )
}

export function App() {
  return (
    <SettingsProvider>
      <ThemeProvider>
        <Shell />
      </ThemeProvider>
    </SettingsProvider>
  )
}
