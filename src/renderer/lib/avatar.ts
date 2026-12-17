/// <reference lib="dom" />
// (Also type-checked by the Node config, which tests the pure maths below.)
/**
 * Avatar crop (PLAN 7.4): the photo is shown covering a circle `viewport` px wide,
 * scaled by `zoom` (1 = the short side fills the circle) and moved by `offset`
 * (display px, photo centre from circle centre). The result is a 256px PNG.
 */

export const AVATAR_SIZE = 256
export const MAX_ZOOM = 4

export interface Size {
  width: number
  height: number
}
export interface Offset {
  x: number
  y: number
}

/** Display pixels per photo pixel. */
const scaleOf = (img: Size, viewport: number, zoom: number) => (viewport / Math.min(img.width, img.height)) * zoom

/** Keeps the photo covering the whole circle. */
export function clampOffset(img: Size, viewport: number, zoom: number, offset: Offset): Offset {
  const scale = scaleOf(img, viewport, zoom)
  const roomX = (img.width * scale - viewport) / 2
  const roomY = (img.height * scale - viewport) / 2
  const clamp = (v: number, room: number) => Math.min(room, Math.max(-room, v)) + 0 // + 0 turns -0 into 0
  return { x: clamp(offset.x, roomX), y: clamp(offset.y, roomY) }
}

/** The square of the photo (in photo pixels) that the circle shows. */
export function cropRect(img: Size, viewport: number, zoom: number, offset: Offset): { sx: number; sy: number; size: number } {
  const scale = scaleOf(img, viewport, zoom)
  const size = viewport / scale
  const centreX = img.width / 2 - offset.x / scale
  const centreY = img.height / 2 - offset.y / scale
  return { sx: centreX - size / 2, sy: centreY - size / 2, size }
}

/** Draws the crop into a 256px circle (transparent corners) and returns a PNG data URL. */
export function renderAvatar(image: CanvasImageSource & Size, viewport: number, zoom: number, offset: Offset): string {
  const canvas = document.createElement('canvas')
  canvas.width = AVATAR_SIZE
  canvas.height = AVATAR_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not available')
  const { sx, sy, size } = cropRect(image, viewport, zoom, offset)
  ctx.beginPath()
  ctx.arc(AVATAR_SIZE / 2, AVATAR_SIZE / 2, AVATAR_SIZE / 2, 0, Math.PI * 2)
  ctx.clip()
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, sx, sy, size, size, 0, 0, AVATAR_SIZE, AVATAR_SIZE)
  return canvas.toDataURL('image/png')
}
