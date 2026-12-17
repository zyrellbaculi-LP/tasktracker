import { MotionConfig, motion } from 'framer-motion'
import { TitleBar } from '../components/TitleBar'
import { LogoMark, Wordmark } from '../components/Logo'

/**
 * App shell. Phase 1 renders the title bar and a placeholder; the header, tabs,
 * theme provider and screens arrive in Phases 3 to 6.
 *
 * Motion rule from Phase 1 on (PLAN section 9): nothing starts hidden. Entrances
 * must look right with no animation, so reduced motion never leaves things invisible.
 */
export function App() {
  return (
    <MotionConfig reducedMotion="user" transition={{ ease: [0.2, 0.8, 0.2, 1], duration: 0.2 }}>
      <div className="flex h-full flex-col bg-bg text-tx">
        <TitleBar />
        <main className="grid flex-1 place-items-center p-7">
          <section className="flex w-[440px] flex-col items-center gap-4 rounded-[18px] border border-bd bg-sf p-6 text-center">
            <div className="flex items-center gap-3">
              <motion.span whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }}>
                <LogoMark />
              </motion.span>
              <Wordmark />
            </div>
            <p className="text-[13px] text-mt">
              Scaffold ready. Today, History and Account arrive in the next phases.
            </p>
          </section>
        </main>
      </div>
    </MotionConfig>
  )
}
