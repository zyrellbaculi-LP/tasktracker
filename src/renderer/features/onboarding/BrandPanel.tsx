/**
 * Welcome's left panel (Phase 11, section 5.1): the logo tile whose stroke draws
 * in, the heading, three feature rows, floating example pills and the footer.
 */
import { motion } from 'framer-motion'
import { CalendarDays, Lock, Plus, type LucideIcon } from 'lucide-react'
import { useMotionPreference } from '../../hooks/useMotionPreference'

const FEATURES: readonly { icon: LucideIcon; tile: string; text: string }[] = [
  { icon: Plus, tile: 'bg-cob text-co', text: 'Log a finished task in seconds' },
  { icon: CalendarDays, tile: 'bg-asb text-as', text: 'See every week on a calendar' },
  { icon: Lock, tile: 'bg-ring text-ac', text: 'Works offline; your data stays on this PC' }
]

/** Styled like History's day pills; they bob out of step with each other. */
const PILLS = [
  { text: 'Storyboard revisions', kind: 'co', left: 0, top: 0, delay: '0s' },
  { text: 'Banner graphics', kind: 'as', left: 108, top: 44, delay: '-2s' },
  { text: 'Quiz build', kind: 'co', left: 28, top: 88, delay: '-4s' }
] as const

const PILL = { co: 'border-co/50 bg-cob', as: 'border-as/50 bg-asb' } as const
const DOT = { co: 'bg-co', as: 'bg-as' } as const

function LogoTile() {
  const reduced = useMotionPreference()
  return (
    <span
      aria-hidden="true"
      className="gold grid size-[72px] shrink-0 place-items-center rounded-[20px] bg-ac text-acx shadow-[0_10px_30px_var(--sh)]"
    >
      <svg viewBox="0 0 24 24" width={44} height={44} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
        <motion.path
          d="M3.5 12.5 8 17l4.5-8.5L15 13l5.5-8.5"
          strokeDasharray={40}
          initial={reduced ? false : { strokeDashoffset: 40 }}
          animate={{ strokeDashoffset: 0 }}
          transition={{ duration: 1.1, delay: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
        />
      </svg>
    </span>
  )
}

export function BrandPanel() {
  return (
    <aside className="flex w-[500px] shrink-0 flex-col gap-7 overflow-hidden border-r border-bd bg-sf pt-14 pr-[52px] pb-10 pl-[52px]">
      <LogoTile />
      <h1 className="glow font-display text-[40px] leading-[1.1] font-bold tracking-[-0.03em] text-tx">
        Welcome to{' '}
        <br />
        Task<span className="text-ac">Tracker</span>
      </h1>
      <p className="text-[16px] leading-normal text-mt">
        Your personal log of everything you finish at work. Let’s get you set up; it takes less than a minute.
      </p>
      <ul className="flex flex-col gap-3">
        {FEATURES.map(({ icon: Icon, tile, text }) => (
          <li key={text} className="flex items-center gap-3 text-[14px] text-tx">
            <span className={`grid size-9 shrink-0 place-items-center rounded-[10px] ${tile}`}>
              <Icon className="size-4" aria-hidden />
            </span>
            {text}
          </li>
        ))}
      </ul>
      <div aria-hidden="true" className="relative h-[130px] shrink-0">
        {PILLS.map((pill) => (
          <span
            key={pill.text}
            className={`welcome-bob absolute inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-semibold text-tx ${PILL[pill.kind]}`}
            style={{ left: pill.left, top: pill.top, animationDelay: pill.delay }}
          >
            <span className={`size-1.5 rounded-full ${DOT[pill.kind]}`} />
            {pill.text}
          </span>
        ))}
      </div>
      <p className="mt-auto text-[12px] text-mt">Powered by Brainwave BPO Inc.</p>
    </aside>
  )
}
