/**
 * The six-tile avatar grid (Phase 11, section 5.3): five animals and "Upload photo".
 * Used by Welcome step 2 and Account's "Change picture" popover. Tiles are toggle
 * buttons; arrow keys move between them. Upload opens the native file dialog, then
 * the round crop; Cancel there keeps the previous choice.
 */
import { motion, type Variants } from 'framer-motion'
import { Check, Upload } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ANIMALS, type Avatar as AvatarValue } from '@shared/profile'
import { useMotionPreference } from '../hooks/useMotionPreference'
import { dataUrlToBlob } from '../lib/avatar'
import { Avatar } from './Avatar'
import { CropDialog } from './CropDialog'

interface Props {
  value: AvatarValue
  onChange(avatar: AvatarValue): void
  /** Smaller tiles, for the Account popover. */
  compact?: boolean
  /** Focus the selected (or first) tile on mount. */
  autoFocus?: boolean
}

interface Photo {
  image: ImageBitmap
  src: string
}

const COLUMNS = 3
const UPLOAD = ANIMALS.length
const SPRING = { type: 'spring', stiffness: 420, damping: 14 } as const

/** The face tilts on hover and while selected (section 6); it follows the tile's state. */
const FACE: Variants = {
  rest: { scale: 1, rotate: 0, transition: SPRING },
  lifted: { scale: 1.08, rotate: -4, transition: SPRING },
  hover: { scale: 1.08, rotate: -4, transition: SPRING }
}
const TILE: Variants = {
  rest: { y: 0 },
  lifted: { y: 0 },
  hover: { y: -3 }
}

const ARROWS: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS }

export function AvatarPicker({ value, onChange, compact = false, autoFocus = false }: Props) {
  const reduced = useMotionPreference()
  const tiles = useRef<(HTMLButtonElement | null)[]>([])
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const selected = value === null ? -1 : value.kind === 'image' ? UPLOAD : ANIMALS.findIndex((a) => a.id === value.id)
  const [focusIndex, setFocusIndex] = useState(Math.max(0, selected))

  useEffect(() => {
    if (autoFocus) tiles.current[Math.max(0, selected)]?.focus()
    // Only on mount: later selections keep focus where the user put it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Free the decoded photo when the crop closes.
  useEffect(() => {
    if (!photo) return
    return () => photo.image.close()
  }, [photo])

  const upload = async () => {
    setError(null)
    let dataUrl: string | null
    try {
      dataUrl = await window.api.profile.pickImage()
    } catch {
      setError('The picture couldn’t be opened')
      return
    }
    if (!dataUrl) return
    try {
      const image = await createImageBitmap(dataUrlToBlob(dataUrl))
      setPhoto({ image, src: dataUrl })
    } catch {
      setError('That image couldn’t be opened')
    }
  }

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const step = ARROWS[event.key]
    if (step === undefined) return
    event.preventDefault()
    const next = index + step
    if (next < 0 || next > UPLOAD) return
    setFocusIndex(next)
    tiles.current[next]?.focus()
  }

  const tileHeight = compact ? 104 : 132
  const faceSize = compact ? 56 : 72
  const tileClass = (isSelected: boolean, dashed = false) =>
    `relative flex w-full flex-col items-center justify-center gap-2 rounded-2xl border bg-sf2 transition-[border-color,box-shadow,background-color] duration-200 outline-none focus-visible:shadow-[0_0_0_3px_var(--ring)] ${
      dashed && !isSelected ? 'border-dashed' : ''
    } ${
      isSelected
        ? 'border-ac bg-[color-mix(in_srgb,var(--sf2),var(--tx)_5%)] shadow-[0_0_0_3px_var(--ring)]'
        : 'border-bd hover:border-mt'
    }`

  const tile = (index: number, label: string, name: string, onSelect: () => void, face: ReactNode, sub?: string) => {
    const isSelected = index === selected
    return (
      <motion.div
        key={index}
        initial={reduced ? false : { opacity: 0, scale: 0.9, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.3, delay: index * 0.06, ease: [0.2, 0.8, 0.2, 1] }}
      >
        <motion.button
          ref={(el) => {
            tiles.current[index] = el
          }}
          type="button"
          aria-pressed={isSelected}
          aria-label={name}
          tabIndex={index === focusIndex ? 0 : -1}
          onFocus={() => setFocusIndex(index)}
          onKeyDown={(event) => onKeyDown(event, index)}
          onClick={onSelect}
          variants={TILE}
          initial={false}
          animate={isSelected ? 'lifted' : 'rest'}
          whileHover="hover"
          className={tileClass(isSelected, index === UPLOAD)}
          style={{ height: tileHeight }}
        >
          <motion.span variants={FACE} className="grid">
            {face}
          </motion.span>
          <span className="flex flex-col items-center leading-tight">
            <span className="text-[13px] font-semibold text-tx">{label}</span>
            {sub && <span className="text-[11px] text-mt">{sub}</span>}
          </span>
          {isSelected && (
            <motion.span
              aria-hidden="true"
              initial={reduced ? false : { scale: 0 }}
              animate={{ scale: 1 }}
              transition={SPRING}
              className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-ac text-acx"
            >
              <Check className="size-3.5" strokeWidth={3} />
            </motion.span>
          )}
        </motion.button>
      </motion.div>
    )
  }

  const uploaded = value?.kind === 'image' ? value.dataUrl : null

  return (
    <div className="flex flex-col gap-2">
      <div className={`grid grid-cols-3 ${compact ? 'gap-2' : 'gap-3'}`}>
        {ANIMALS.map((animal, index) =>
          tile(index, animal.label, `${animal.label} avatar`, () => onChange({ kind: 'animal', id: animal.id }), <Avatar avatar={{ kind: 'animal', id: animal.id }} name="" size={faceSize} decorative />)
        )}
        {tile(
          UPLOAD,
          'Upload photo',
          'Upload your own photo',
          () => void upload(),
          uploaded ? (
            <Avatar avatar={{ kind: 'image', dataUrl: uploaded }} name="" size={faceSize} decorative />
          ) : (
            <span className="grid place-items-center rounded-full bg-bd text-tx" style={{ width: faceSize, height: faceSize }}>
              <Upload className="size-5" aria-hidden />
            </span>
          ),
          'PNG or JPG'
        )}
      </div>
      {error && (
        <p role="alert" className="text-[12px] font-medium text-er">
          {error}
        </p>
      )}
      {photo && (
        <CropDialog
          image={photo.image}
          src={photo.src}
          onUse={(dataUrl) => {
            setPhoto(null)
            onChange({ kind: 'image', dataUrl })
          }}
          onCancel={() => setPhoto(null)}
        />
      )}
    </div>
  )
}
