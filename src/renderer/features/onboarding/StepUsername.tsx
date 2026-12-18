/**
 * Welcome step 1 (Phase 11, section 5.2): the username, which is required. An empty
 * or blank name shakes the field and shows an error; Continue is muted but still
 * clickable, so the user learns why it won't go on.
 */
import { motion, useAnimate } from 'framer-motion'
import { AlertCircle, ArrowRight } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { USERNAME_MAX, isValidUsername } from '@shared/profile'
import { useMotionPreference } from '../../hooks/useMotionPreference'
import { SHAKE, SHAKE_MS } from '../today/formRules'

const REQUIRED = 'Please enter a username to continue.'

interface Props {
  name: string
  onNameChange(name: string): void
  onContinue(): void
}

export function StepUsername({ name, onNameChange, onContinue }: Props) {
  const ids = useId()
  const reduced = useMotionPreference()
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState(false)
  const [shakeScope, animate] = useAnimate<HTMLDivElement>()
  const valid = isValidUsername(name)

  useEffect(() => inputRef.current?.focus(), [])

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (valid) {
      onContinue()
      return
    }
    setError(true)
    inputRef.current?.focus()
    if (!reduced && shakeScope.current) void animate(shakeScope.current, SHAKE, { duration: SHAKE_MS / 1000 })
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-7">
      <div className="flex flex-col gap-2">
        <h2 className="glow font-display text-[30px] leading-tight font-semibold text-tx">First, what should we call you?</h2>
        <p className="text-[15px] text-mt">Your name appears in the header and on your exports.</p>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <label htmlFor={`${ids}-name`} className="text-[13px] font-semibold text-tx">
            Username <span aria-hidden="true" className="text-er">*</span>
          </label>
          <span aria-hidden="true" className="text-[12px] text-mt tabular-nums">
            {[...name].length}/{USERNAME_MAX}
          </span>
        </div>
        <div ref={shakeScope}>
          <input
            ref={inputRef}
            id={`${ids}-name`}
            value={name}
            maxLength={USERNAME_MAX}
            placeholder="e.g. Zyzy"
            autoComplete="off"
            spellCheck={false}
            aria-required="true"
            aria-invalid={error}
            aria-describedby={error ? `${ids}-error` : undefined}
            onChange={(event) => {
              onNameChange(event.target.value)
              setError(false)
            }}
            className={`h-[52px] w-full rounded-xl border bg-sf2 px-4 text-[16px] text-tx outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-mt focus:shadow-[0_0_0_4px_var(--ring)] ${
              error ? 'border-er focus:border-er' : 'border-bd focus:border-ac'
            }`}
          />
        </div>
        {error && (
          <motion.p
            id={`${ids}-error`}
            role="alert"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2, delay: reduced ? 0 : SHAKE_MS / 1000 }}
            className="flex items-center gap-1.5 text-[13px] font-medium text-er"
          >
            <AlertCircle className="size-4 shrink-0" aria-hidden />
            {REQUIRED}
          </motion.p>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <button
          type="submit"
          className={`flex h-[54px] w-full items-center justify-center gap-2 rounded-[14px] text-[16px] font-semibold transition-[background-color,color,transform] duration-200 active:scale-[0.99] ${
            valid ? 'gold bg-ac text-acx hover:-translate-y-px' : 'bg-bd text-mt'
          }`}
        >
          Continue
          <ArrowRight className="size-[18px]" aria-hidden />
        </button>
        <p className="text-center text-[12px] text-mt">Required · press Enter to continue</p>
      </div>
    </form>
  )
}
