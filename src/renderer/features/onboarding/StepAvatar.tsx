/**
 * Welcome step 2 (Phase 11, section 5.3): an optional profile picture. A live
 * preview, the shared AvatarPicker, then Back / Skip for now / Finish setup.
 */
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { describeAvatar, type Avatar as AvatarValue } from '@shared/profile'
import { Avatar } from '../../components/Avatar'
import { AvatarPicker } from '../../components/AvatarPicker'
import { useMotionPreference } from '../../hooks/useMotionPreference'

interface Props {
  name: string
  avatar: AvatarValue
  onAvatarChange(avatar: AvatarValue): void
  onBack(): void
  onSkip(): void
  onFinish(): void
}

const avatarKey = (avatar: AvatarValue) =>
  avatar === null ? 'none' : avatar.kind === 'animal' ? avatar.id : `image:${avatar.dataUrl.length}:${avatar.dataUrl.slice(-16)}`

export function StepAvatar({ name, avatar, onAvatarChange, onBack, onSkip, onFinish }: Props) {
  const reduced = useMotionPreference()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const picked = avatar !== null

  useEffect(() => headingRef.current?.focus(), [])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-5">
        <span className="relative grid size-[88px] shrink-0 place-items-center rounded-full shadow-[0_0_0_4px_var(--bg),0_0_0_6px_var(--ac)]">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={avatarKey(avatar)}
              className="grid"
              initial={reduced ? false : { opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.25 }}
            >
              <Avatar avatar={avatar} name={name} size={88} label={`Your picture: ${describeAvatar(avatar, name)}`} />
            </motion.span>
          </AnimatePresence>
        </span>
        <div className="flex min-w-0 flex-col gap-1.5">
          <h2 ref={headingRef} tabIndex={-1} className="glow font-display text-[28px] leading-tight font-semibold text-tx outline-none">
            Nice to meet you, {name}!
          </h2>
          <p className="text-[14px] text-mt">Pick a buddy or upload your own photo. This step is optional.</p>
        </div>
      </div>

      <AvatarPicker value={avatar} onChange={onAvatarChange} />

      {avatar?.kind === 'image' && (
        <p className="-mt-3 text-[12px] text-mt">Opens a file picker, then a round crop: drag to position, scroll to zoom.</p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="h-11 rounded-xl border border-bd px-5 text-[14px] font-semibold text-tx transition-colors hover:bg-sf2"
        >
          Back
        </button>
        <span className="flex-1" />
        <button
          type="button"
          onClick={onSkip}
          className="px-2 text-[14px] font-medium text-mt underline underline-offset-4 hover:text-tx"
        >
          Skip for now
        </button>
        <button
          type="button"
          aria-disabled={!picked}
          onClick={() => {
            if (picked) onFinish()
          }}
          className={`h-11 rounded-xl px-5 text-[14px] font-semibold transition-[background-color,color,transform] duration-200 ${
            picked ? 'gold bg-ac text-acx hover:-translate-y-px active:scale-[0.97]' : 'cursor-not-allowed bg-bd text-mt'
          }`}
        >
          Finish setup
        </button>
      </div>
    </div>
  )
}
