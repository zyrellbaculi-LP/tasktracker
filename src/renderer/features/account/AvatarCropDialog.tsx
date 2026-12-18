/**
 * Crop a photo to a circle (PLAN 7.4): drag to move it, zoom with the slider or the
 * mouse wheel (arrow keys move it too). "Use photo" returns a 256px PNG data URL.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react'
import { clampOffset, MAX_ZOOM, renderAvatar, type Offset } from '../../lib/avatar'

export const CROP_VIEWPORT = 240
const KEY_STEP = 10

interface Props {
  /** Decoded photo (an ImageBitmap in the app). */
  image: ImageBitmap
  /** Object URL of the same file, for display. */
  src: string
  onUse(dataUrl: string): void
  onCancel(): void
}

export function AvatarCropDialog({ image, src, onUse, onCancel }: Props) {
  const ids = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 })
  const [error, setError] = useState<string | null>(null)
  const drag = useRef<{ x: number; y: number; start: Offset } | null>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
      opener?.focus()
    }
  }, [])

  const move = (next: Offset, nextZoom = zoom) => setOffset(clampOffset(image, CROP_VIEWPORT, nextZoom, next))
  const zoomTo = (value: number) => {
    const next = Math.min(MAX_ZOOM, Math.max(1, value))
    setZoom(next)
    move(offset, next)
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, start: offset }
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d) move({ x: d.start.x + event.clientX - d.x, y: d.start.y + event.clientY - d.y })
  }
  const onWheel = (event: WheelEvent) => zoomTo(zoom * (event.deltaY < 0 ? 1.1 : 1 / 1.1))
  const onKeyDown = (event: KeyboardEvent) => {
    const steps: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    const step = steps[event.key]
    if (!step) return
    event.preventDefault()
    const [dx, dy] = step
    move({ x: offset.x + dx * KEY_STEP, y: offset.y + dy * KEY_STEP })
  }

  const use = () => {
    try {
      onUse(renderAvatar(image, CROP_VIEWPORT, zoom, offset))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  const scale = (CROP_VIEWPORT / Math.min(image.width, image.height)) * zoom

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={`${ids}-title`}
      onClose={onCancel}
      className="neon m-auto w-[360px] rounded-[18px] border border-bd bg-sf p-6 text-tx shadow-[var(--shadow-popover)] backdrop:bg-bg/70"
    >
      <h2 id={`${ids}-title`} className="glow font-display text-[22px] font-semibold">
        Crop your photo
      </h2>
      <p className="mt-1 text-[13px] text-mt">Drag to move it, zoom to fit.</p>

      <div
        role="img"
        aria-label="Photo position. Drag, or use the arrow keys, to move it."
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onWheel={onWheel}
        onKeyDown={onKeyDown}
        className="relative mx-auto mt-5 cursor-grab touch-none overflow-hidden rounded-full border-2 border-ac bg-sf2 active:cursor-grabbing"
        style={{ width: CROP_VIEWPORT, height: CROP_VIEWPORT }}
      >
        <img
          src={src}
          alt=""
          draggable={false}
          className="pointer-events-none absolute top-1/2 left-1/2 max-w-none select-none"
          style={{
            width: image.width * scale,
            height: image.height * scale,
            transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`
          }}
        />
      </div>

      <label className="mt-5 flex items-center gap-3 text-[13px] text-mt">
        <span>Zoom</span>
        <input
          type="range"
          aria-label="Zoom"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          onChange={(event) => zoomTo(Number(event.target.value))}
          className="flex-1 accent-[var(--ac)]"
        />
      </label>

      {error && (
        <p role="alert" className="mt-3 text-[12px] font-medium text-er">
          {error}
        </p>
      )}

      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-11 rounded-xl border border-bd px-4 text-[14px] font-medium hover:bg-sf2"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={use}
          className="gold h-11 rounded-xl bg-ac px-5 text-[14px] font-semibold text-acx transition-transform hover:-translate-y-px active:scale-[0.97]"
        >
          Use photo
        </button>
      </div>
    </dialog>
  )
}
