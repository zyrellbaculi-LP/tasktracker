/**
 * "Your profile" (PLAN 7.4): a 128px avatar with a camera button (PNG/JPG, cropped
 * to a circle and stored as a 256px PNG), and the username with Save profile.
 */
import { Camera } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Avatar } from '../../components/Avatar'
import { FIELD, FIELD_ERROR, LABEL } from '../../components/fieldStyles'
import { useToast } from '../../components/Toast'
import { useSettings } from '../../hooks/useSettings'
import { AvatarCropDialog } from './AvatarCropDialog'

export const USERNAME_MAX = 40
const ACCEPTED = ['image/png', 'image/jpeg']

interface Photo {
  image: ImageBitmap
  src: string
}

export function ProfileCard() {
  const ids = useId()
  const { settings, update } = useSettings()
  const { show } = useToast()
  const [name, setName] = useState(settings['profile.username'])
  const [nameError, setNameError] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [photo, setPhoto] = useState<Photo | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const avatar = settings['profile.avatar']

  // Free the decoded photo and its object URL when the dialog closes.
  useEffect(() => {
    if (!photo) return
    return () => {
      photo.image.close()
      URL.revokeObjectURL(photo.src)
    }
  }, [photo])

  const onFile = async (file: File | undefined) => {
    if (fileRef.current) fileRef.current.value = '' // choosing the same file again still fires
    if (!file) return
    setPhotoError(null)
    if (!ACCEPTED.includes(file.type)) {
      setPhotoError('Choose a PNG or JPG image')
      return
    }
    try {
      const image = await createImageBitmap(file)
      setPhoto({ image, src: URL.createObjectURL(file) })
    } catch {
      setPhotoError('That image couldn’t be opened')
    }
  }

  const saveAvatar = async (dataUrl: string | null) => {
    setPhoto(null)
    try {
      await update('profile.avatar', dataUrl)
    } catch {
      setPhotoError('The photo couldn’t be saved')
    }
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (trimmed === '') {
      setNameError('Username is required')
      return
    }
    try {
      await update('profile.username', trimmed)
      setName(trimmed)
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

      <div className="flex flex-col items-center gap-3">
        <div className="relative rounded-full border-2 border-bd p-1.5">
          <Avatar name={settings['profile.username']} src={avatar} size={128} />
          <button
            type="button"
            aria-label="Change photo"
            onClick={() => fileRef.current?.click()}
            className="absolute right-0 bottom-0 grid size-11 place-items-center rounded-full border-2 border-sf bg-tx text-bg transition-transform hover:-translate-y-px active:scale-[0.97]"
          >
            <Camera className="size-[18px]" aria-hidden />
          </button>
          <input
            ref={fileRef}
            type="file"
            aria-label="Choose a photo"
            accept="image/png,image/jpeg"
            tabIndex={-1}
            onChange={(event) => void onFile(event.target.files?.[0])}
            className="sr-only"
          />
        </div>
        <p className="text-center text-[12px] leading-relaxed text-mt">
          PNG or JPG, cropped to a circle.
          <br />
          Stored only on this computer.
        </p>
        {avatar && (
          <button
            type="button"
            onClick={() => void saveAvatar(null)}
            className="text-[12px] font-medium text-mt underline-offset-2 hover:text-tx hover:underline"
          >
            Remove photo
          </button>
        )}
        {photoError && (
          <p role="alert" className="text-[12px] font-medium text-er">
            {photoError}
          </p>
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

      {photo && (
        <AvatarCropDialog
          image={photo.image}
          src={photo.src}
          onUse={(dataUrl) => void saveAvatar(dataUrl)}
          onCancel={() => setPhoto(null)}
        />
      )}
    </section>
  )
}
