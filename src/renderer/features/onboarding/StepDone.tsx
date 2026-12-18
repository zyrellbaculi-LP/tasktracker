/**
 * Welcome step 3 (Phase 11, section 5.4): the chosen avatar pops in with sparkles,
 * then Start tracking saves the profile and opens Today.
 */
import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { Avatar as AvatarValue } from '@shared/profile'
import { Avatar } from '../../components/Avatar'
import { useMotionPreference } from '../../hooks/useMotionPreference'

interface Props {
  name: string
  avatar: AvatarValue
  /** True while Start tracking is saving. */
  busy: boolean
  error: string | null
  onStart(): void
  onBack(): void
}

/** Teal, amber and accent dots around the avatar, pulsing outwards in turn. */
const SPARKLES = [
  { colour: 'bg-co', size: 12, left: -8, top: 26, delay: '0s' },
  { colour: 'bg-as', size: 10, left: 140, top: 6, delay: '0.5s' },
  { colour: 'bg-ac', size: 8, left: 152, top: 112, delay: '1s' }
] as const

export function StepDone({ name, avatar, busy, error, onStart, onBack }: Props) {
  const reduced = useMotionPreference()
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => headingRef.current?.focus(), [])

  return (
    <div className="flex flex-col items-center gap-[22px] text-center">
      <div className="relative size-[150px]">
        <motion.span
          className="grid rounded-full shadow-[0_0_0_6px_var(--bg),0_0_0_8px_var(--ac),0_18px_50px_var(--sh)]"
          initial={reduced ? false : { scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 14 }}
        >
          <Avatar avatar={avatar} name={name} size={150} />
        </motion.span>
        {!reduced &&
          SPARKLES.map((sparkle) => (
            <span
              key={sparkle.delay}
              aria-hidden="true"
              className={`welcome-sparkle absolute rounded-full ${sparkle.colour}`}
              style={{ width: sparkle.size, height: sparkle.size, left: sparkle.left, top: sparkle.top, animationDelay: sparkle.delay }}
            />
          ))}
      </div>

      <div className="flex flex-col gap-2">
        <h2 ref={headingRef} tabIndex={-1} className="glow font-display text-[32px] leading-tight font-semibold text-tx outline-none">
          You’re all set, {name}!
        </h2>
        <p className="text-[15px] text-mt">
          {avatar === null
            ? 'We’ll use your initial for now. Add a picture anytime in Account.'
            : 'Your profile is ready. Let’s log your first task.'}
        </p>
      </div>

      <button
        type="button"
        onClick={onStart}
        aria-disabled={busy}
        className="gold flex h-[54px] w-[320px] items-center justify-center gap-2 rounded-[14px] bg-ac text-[16px] font-semibold text-acx transition-transform hover:-translate-y-px active:scale-[0.97]"
      >
        Start tracking
        <ArrowRight className="size-[18px]" aria-hidden />
      </button>
      {error && (
        <p role="alert" className="text-[13px] font-medium text-er">
          {error}
        </p>
      )}
      <button type="button" onClick={onBack} className="text-[13px] text-mt hover:text-tx hover:underline">
        Back to profile picture
      </button>
    </div>
  )
}
