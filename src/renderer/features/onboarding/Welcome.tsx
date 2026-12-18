/**
 * First-run welcome (Phase 11): 'name' → 'avatar' → 'done'. Shown instead of the
 * app until setup is finished. Nothing is saved until Step 3; reaching it saves
 * the profile, so closing the app there keeps it, and Start tracking saves again
 * with the final choice before opening Today.
 */
import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { cleanUsername, type Avatar as AvatarValue } from '@shared/profile'
import { useMotionPreference } from '../../hooks/useMotionPreference'
import { BrandPanel } from './BrandPanel'
import { StepAvatar } from './StepAvatar'
import { StepDone } from './StepDone'
import { StepUsername } from './StepUsername'

type Step = 'name' | 'avatar' | 'done'

const EASE = [0.2, 0.8, 0.2, 1] as const
const SAVE_FAILED = 'Your profile couldn’t be saved. Try again.'

interface Props {
  /** Setup is saved: open the app. */
  onDone(): void | Promise<void>
}

function Progress({ step }: { step: 'name' | 'avatar' }) {
  const reduced = useMotionPreference()
  const second = step === 'avatar'
  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-[12px] font-semibold tracking-[0.08em] text-mt uppercase">
        {second ? 'STEP 2 OF 2 · PROFILE PICTURE (OPTIONAL)' : 'STEP 1 OF 2 · YOUR NAME'}
      </p>
      <div aria-hidden="true" className="flex gap-1.5">
        <span className="h-[5px] flex-1 rounded-full bg-ac" />
        <span className="relative h-[5px] flex-1 overflow-hidden rounded-full bg-bd">
          <motion.span
            className="absolute inset-0 origin-left rounded-full bg-ac"
            initial={false}
            animate={{ scaleX: second ? 1 : 0 }}
            transition={reduced ? { duration: 0 } : { duration: 0.3, ease: EASE }}
          />
        </span>
      </div>
    </div>
  )
}

export function Welcome({ onDone }: Props) {
  const reduced = useMotionPreference()
  const [step, setStep] = useState<Step>('name')
  /** +1 going forward, -1 going back: the new step slides in from that side. */
  const [direction, setDirection] = useState(1)
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState<AvatarValue>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const username = cleanUsername(name)

  const go = (next: Step, dir: 1 | -1) => {
    setDirection(dir)
    setError(null)
    setStep(next)
  }

  const save = useCallback(() => window.api.onboarding.complete({ username, avatar }), [username, avatar])

  // Reaching Step 3 saves at once: the name is valid, so closing the app here keeps it.
  useEffect(() => {
    if (step === 'done') save().catch(() => setError(SAVE_FAILED))
  }, [step, save])

  const start = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await save()
      await onDone()
    } catch {
      setError(SAVE_FAILED)
      setBusy(false)
    }
  }

  const slide = reduced
    ? { initial: false as const, exit: { opacity: 0, transition: { duration: 0 } } }
    : {
        initial: { opacity: 0, x: 28 * direction },
        exit: { opacity: 0, transition: { duration: 0.15 } }
      }

  return (
    <div className="flex min-h-0 flex-1">
      <BrandPanel />
      <div className="flex min-w-0 flex-1 items-center justify-center overflow-auto px-10 py-8">
        <div className="flex w-[560px] max-w-full flex-col gap-7">
          {step !== 'done' && <Progress step={step} />}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              {...slide}
              animate={{ opacity: 1, x: 0 }}
              transition={reduced ? { duration: 0 } : { duration: 0.45, ease: EASE }}
            >
              {step === 'name' && <StepUsername name={name} onNameChange={setName} onContinue={() => go('avatar', 1)} />}
              {step === 'avatar' && (
                <StepAvatar
                  name={username}
                  avatar={avatar}
                  onAvatarChange={setAvatar}
                  onBack={() => go('name', -1)}
                  onSkip={() => {
                    setAvatar(null)
                    go('done', 1)
                  }}
                  onFinish={() => go('done', 1)}
                />
              )}
              {step === 'done' && (
                <StepDone
                  name={username}
                  avatar={avatar}
                  busy={busy}
                  error={error}
                  onStart={() => void start()}
                  onBack={() => go('avatar', -1)}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
