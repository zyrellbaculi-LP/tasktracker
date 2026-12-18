/**
 * App shell (PLAN 7): title bar, header, and the three screens (Today and History
 * are tabs; Account opens from the avatar pill). The Today form's draft lives here,
 * so a half-typed task survives a look at another screen. Settings and theme
 * providers wrap everything; tab switches crossfade and slide 12px (PLAN 9). On
 * launch a short splash plays, then the Today panels slide in (PLAN 7.5). The
 * theme's decoration sits behind everything (PLAN 8.4). Until first-run setup is
 * done, the Welcome screen shows instead, with no header, tabs or shortcuts
 * (Phase 11); finishing it fades to Today with the header sliding in.
 */
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { needsOnboarding } from '@shared/profile'
import { Header } from '../components/Header'
import { TitleBar } from '../components/TitleBar'
import { ToastProvider } from '../components/Toast'
import { AccountPage } from '../features/account/AccountPage'
import { Welcome } from '../features/onboarding/Welcome'
import { HistoryPage } from '../features/history/HistoryPage'
import { DraftProvider } from '../features/today/draft'
import { TodayPage } from '../features/today/TodayPage'
import { useMotionPreference } from '../hooks/useMotionPreference'
import { SettingsProvider, useSettings } from '../hooks/useSettings'
import { useAppShortcuts } from '../hooks/useShortcuts'
import { ThemeDecor } from '../theme/decor/ThemeDecor'
import { ThemeProvider } from '../theme/ThemeProvider'
import { SPLASH_MS, Splash } from './Splash'
import { isTab, panelId, tabId, type Screen } from './tabs'

const EASE = [0.2, 0.8, 0.2, 1] as const

/** How the app appears: the usual launch (splash, then Today), or straight after Welcome. */
type Entrance = 'launch' | 'welcome'

function Shell({ entrance }: { entrance: Entrance }) {
  const [tab, setTab] = useState<Screen>('today')
  const reduced = useMotionPreference()
  const afterWelcome = entrance === 'welcome'
  // The launch intro plays once, and never under reduced motion. After Welcome
  // there's no splash: the header and the Today panels slide straight in.
  const [splash, setSplash] = useState(!reduced && !afterWelcome)
  const [intro, setIntro] = useState(!reduced)
  useEffect(() => {
    if (!splash) return
    const timer = setTimeout(() => setSplash(false), SPLASH_MS)
    return () => clearTimeout(timer)
  }, [splash])
  const changeTab = useCallback((next: Screen) => {
    setIntro(false)
    setTab(next)
  }, [])
  // Ctrl+N: go to Today and focus Task Name (once, when the form is there).
  // Coming from Welcome, Task Name starts focused.
  const [focusName, setFocusName] = useState(afterWelcome)
  const onNewTask = useCallback(() => {
    changeTab('today')
    setFocusName(true)
  }, [changeTab])
  const onNameFocused = useCallback(() => setFocusName(false), [])
  useAppShortcuts(changeTab, onNewTask)
  // The tray's "Log a task…" does what Ctrl+N does (PLAN 7.6).
  useEffect(() => window.api.app.onNewTask(onNewTask), [onNewTask])

  return (
    <>
      <motion.div
        className="relative z-[1]"
        initial={afterWelcome && !reduced ? { opacity: 0, y: -12 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE }}
      >
        <Header tab={tab} onTabChange={changeTab} />
      </motion.div>
        <main className="relative z-[1] min-h-0 flex-1">
          {/*
            The first screen is never hidden waiting for its own fade. Presence's initial
            is only true during the launch intro, so the Today panels inside can slide in
            (initial={false} here would switch off every descendant's entrance).
          */}
          <AnimatePresence mode="wait" initial={intro}>
            <motion.section
              key={tab}
              {...(isTab(tab)
                ? { id: panelId(tab), role: 'tabpanel', 'aria-labelledby': tabId(tab) }
                : { role: 'region', 'aria-label': 'Account' })}
              className="absolute inset-0 overflow-auto"
              initial={intro ? false : { opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={reduced ? { duration: 0 } : { duration: 0.25, ease: EASE }}
            >
              {tab === 'today' && (
                <TodayPage
                  focusName={focusName}
                  onNameFocused={onNameFocused}
                  introDelay={intro && !reduced ? (afterWelcome ? 0.1 : SPLASH_MS / 1000) : null}
                />
              )}
              {tab === 'history' && <HistoryPage />}
              {tab === 'account' && <AccountPage />}
            </motion.section>
          </AnimatePresence>
        </main>
      <AnimatePresence>{splash && !reduced && <Splash />}</AnimatePresence>
    </>
  )
}

/** The title bar and theme decoration, then Welcome or the app. */
function Root() {
  const { settings, reload } = useSettings()
  const reduced = useMotionPreference()
  const [welcome, setWelcome] = useState(() => needsOnboarding(settings))
  const [entrance, setEntrance] = useState<Entrance>('launch')
  // CSS transitions and loops (hover lifts, petals, grid) follow the motion switch.
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduced)
  }, [reduced])

  const finishWelcome = useCallback(async () => {
    await reload()
    setEntrance('welcome')
    setWelcome(false)
  }, [reload])

  return (
    // Reduced motion (Windows setting or Settings → Animations): no movement anywhere.
    <MotionConfig reducedMotion={reduced ? 'always' : 'never'} transition={{ ease: EASE, duration: 0.2 }}>
      <div className="relative isolate flex h-full flex-col bg-bg text-tx">
        <ThemeDecor />
        <TitleBar />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={welcome ? 'welcome' : 'app'}
            className="relative z-[1] flex min-h-0 flex-1 flex-col"
            exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.3 } }}
          >
            {welcome ? <Welcome onDone={finishWelcome} /> : <Shell entrance={entrance} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}

export function App() {
  return (
    <SettingsProvider>
      <ThemeProvider>
        <ToastProvider>
          <DraftProvider>
            <Root />
          </DraftProvider>
        </ToastProvider>
      </ThemeProvider>
    </SettingsProvider>
  )
}
