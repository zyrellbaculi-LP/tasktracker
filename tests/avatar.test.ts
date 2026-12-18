import { describe, expect, it } from 'vitest'
import { AVATAR_SIZE, clampOffset, cropRect, dataUrlToBlob } from '@renderer/lib/avatar'

// An 800x600 photo in a 240px crop circle: at zoom 1 the short side fills it (scale 0.4).
const img = { width: 800, height: 600 }
const V = 240

describe('cropRect', () => {
  it('saves 256px avatars', () => {
    expect(AVATAR_SIZE).toBe(256)
  })

  it('at zoom 1 and centred, takes the middle square of the short side', () => {
    expect(cropRect(img, V, 1, { x: 0, y: 0 })).toEqual({ sx: 100, sy: 0, size: 600 })
  })

  it('zooming in takes a smaller square around the centre', () => {
    expect(cropRect(img, V, 2, { x: 0, y: 0 })).toEqual({ sx: 250, sy: 150, size: 300 })
  })

  it('dragging the photo right shows more of its left side', () => {
    expect(cropRect(img, V, 1, { x: 40, y: 0 })).toEqual({ sx: 0, sy: 0, size: 600 })
  })

  it('works for portrait photos too', () => {
    expect(cropRect({ width: 600, height: 900 }, V, 1, { x: 0, y: 0 })).toEqual({ sx: 0, sy: 150, size: 600 })
  })
})

describe('clampOffset', () => {
  it('keeps the photo covering the circle', () => {
    expect(clampOffset(img, V, 1, { x: 500, y: 30 })).toEqual({ x: 40, y: 0 })
    expect(clampOffset(img, V, 1, { x: -500, y: -30 })).toEqual({ x: -40, y: 0 })
  })

  it('allows more movement when zoomed in', () => {
    // zoom 2: shown 640x480 → room of 200 and 120 each side
    expect(clampOffset(img, V, 2, { x: 500, y: -500 })).toEqual({ x: 200, y: -120 })
    expect(clampOffset(img, V, 2, { x: 10, y: 20 })).toEqual({ x: 10, y: 20 })
  })
})

describe('dataUrlToBlob', () => {
  it('decodes a base64 data URL into a typed blob, without fetch', async () => {
    const blob = dataUrlToBlob('data:image/jpeg;base64,AQID/w==')
    expect(blob.type).toBe('image/jpeg')
    expect([...new Uint8Array(await blob.arrayBuffer())]).toEqual([1, 2, 3, 255])
  })

  it('refuses anything that is not a base64 image data URL', () => {
    expect(() => dataUrlToBlob('https://example.com/a.png')).toThrow()
    expect(() => dataUrlToBlob('data:text/html;base64,PGI+')).toThrow()
  })
})
