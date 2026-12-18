/**
 * "Your profile" (PLAN 7.4, Phase 11 section 4.2): a 128px avatar whose camera
 * button opens a "Change picture" popover (the same AvatarPicker as Welcome, plus
 * Remove picture), and the username with Save profile.
 */
import { Camera } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { USERNAME_MAX, cleanUsername, isValidUsername, type Avatar as AvatarValue } from '@shared/profile'
import { Avatar } from '../../components/Avatar'
import { AvatarPicker } from '../../components/AvatarPicker'
import { FIELD, FIELD_ERROR, LABEL } from '../../components/fieldStyles'
import { useToast } from '../../components/Toast'
import { useSettings } from '../../hooks/useSettings'

export function ProfileCard() {
  const ids = useId()
  const { settings, update } = useSettings()
  const { show } = useToast()
  const [name, setName] = useState(settings['profile.username'])
  const [nameError, setNameError] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const cameraRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(false)
  const avatar = settings['profile.avatar']

  // Focus goes back to the camera button when the popover closes.
  useEffect(() => {
    if (wasOpen.current && !pickerOpen) cameraRef.current?.focus()
    wasOpen.current = pickerOpen
  }, [pickerOpen])

  // A click outside closes it (the crop dialog is inside it in the DOM).
  useEffect(() => {
    if (!pickerOpen) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (!popoverRef.current?.contains(target) && !cameraRef.current?.contains(target)) setPickerOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [pickerOpen])

  const choose = async (next: AvatarValue) => {
    setPickerOpen(false)
    setPhotoError(null)
    try {
      await update('profile.avatar', next)
    } catch {
      setPhotoError('The picture couldn’t be saved')
    }
  }

  const onPopoverKeyDown = (event: KeyboardEvent) => {
    // While the crop dialog is open, Esc only closes the crop.
    if (event.key !== 'Escape' || popoverRef.current?.querySelector('dialog[open]')) return
    event.stopPropagation()
    setPickerOpen(false)
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!isValidUsername(name)) {
      setNameError('Username is required')
      return
    }
    const clean = cleanUsername(name)
    try {
      await update('profile.username', clean)
      setName(clean)
      show({ message: 'Profile saved' })
    } catch (cause) {
      setNameError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  return (
    <section
      aria-labelledby={`${ids}-title`}
      className="neon flex w-[360px] shrink-0 flex-col gap-5 overflow-auto rounded-[18px] border border-bd bg-sf p-6"
    >
      <h2 id={`${ids}-title`} className="glow font-display text-[22px] font-semibold">
        Your profile
      </h2>

      <div className="relative flex flex-col items-center gap-3">
        <div className="relative rounded-full border-2 border-bd p-1.5">
          <Avatar avatar={avatar} name={settings['profile.username']} size={128} />
          <button
            ref={cameraRef}
            type="button"
            aria-label="Change picture"
            aria-haspopup="dialog"
            aria-expanded={pickerOpen}
            aria-controls={pickerOpen ? `${ids}-picker` : undefined}
            onClick={() => setPickerOpen((open) => !open)}
            className="absolute right-0 bottom-0 grid size-11 place-items-center rounded-full border-2 border-sf bg-tx text-bg transition-transform hover:-translate-y-px active:scale-[0.97]"
          >
            <Camera className="size-[18px]" aria-hidden />
          </button>
        </div>
        <p className="text-center text-[12px] leading-relaxed text-mt">
          Pick a buddy, or a PNG or JPG cropped to a circle.
          <br />
          Stored only on this computer.
        </p>
        {photoError && (
          <p role="alert" className="text-[12px] font-medium text-er">
            {photoError}
          </p>
        )}

        {pickerOpen && (
          <div
            ref={popoverRef}
            id={`${ids}-picker`}
            role="dialog"
            aria-label="Change picture"
            onKeyDown={onPopoverKeyDown}
            className="neon absolute top-[150px] z-30 flex w-[312px] flex-col gap-3 rounded-2xl border border-ac bg-sf p-4 shadow-[var(--shadow-popover)]"
          >
            <p className="text-[14px] font-semibold text-tx">Change picture</p>
            <AvatarPicker value={avatar} onChange={(next) => void choose(next)} compact autoFocus />
            {avatar !== null && (
              <button
                type="button"
                onClick={() => void choose(null)}
                className="self-start text-[13px] font-medium text-mt underline-offset-2 hover:text-tx hover:underline"
              >
                Remove picture
              </button>
            )}
          </div>
        )}
      </div>

      <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-name`} className={LABEL}>
            Username
          </label>
          <input
            id={`${ids}-name`}
            value={name}
            maxLength={USERNAME_MAX}
            autoComplete="off"
            aria-invalid={nameError !== null}
            aria-describedby={nameError ? `${ids}-name-error` : undefined}
            onChange={(event) => {
              setName(event.target.value)
              setNameError(null)
            }}
            className={`${FIELD} h-11 ${nameError ? FIELD_ERROR : ''}`}
          />
          {nameError && (
            <p id={`${ids}-name-error`} className="text-[12px] font-medium text-er">
              {nameError}
            </p>
          )}
        </div>
        <button
          type="submit"
          className="gold h-12 rounded-xl bg-ac text-[15px] font-semibold text-acx transition-transform hover:-translate-y-px active:scale-[0.97]"
        >
          Save profile
        </button>
      </form>
    </section>
  )
}
