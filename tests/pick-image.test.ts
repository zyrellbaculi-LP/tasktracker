import { describe, expect, it, vi } from 'vitest'
import { IMAGE_MAX_BYTES, pickImage, type PickImageDeps } from '../src/main/pickImage'

const bytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47])

const deps = (over: Partial<PickImageDeps> = {}): PickImageDeps => ({
  showOpen: async () => 'C:\\Pictures\\me.png',
  fileSize: async () => bytes.length,
  readFile: async () => bytes,
  warn: vi.fn(async () => {}),
  ...over
})

describe('pickImage', () => {
  it('returns the picked file as a data URL with its image type', async () => {
    await expect(pickImage(deps())).resolves.toBe(`data:image/png;base64,${Buffer.from(bytes).toString('base64')}`)
    await expect(pickImage(deps({ showOpen: async () => 'C:\\a\\Me.JPG' }))).resolves.toMatch(/^data:image\/jpeg;base64,/)
    await expect(pickImage(deps({ showOpen: async () => 'C:\\a\\me.jpeg' }))).resolves.toMatch(/^data:image\/jpeg;base64,/)
    await expect(pickImage(deps({ showOpen: async () => 'C:\\a\\me.webp' }))).resolves.toMatch(/^data:image\/webp;base64,/)
  })

  it('returns null when the dialog is cancelled', async () => {
    const readFile = vi.fn(async () => bytes)
    await expect(pickImage(deps({ showOpen: async () => null, readFile }))).resolves.toBeNull()
    expect(readFile).not.toHaveBeenCalled()
  })

  it('refuses a file over 10 MB without reading it, and says why', async () => {
    const readFile = vi.fn(async () => bytes)
    const warn = vi.fn(async () => {})
    await expect(pickImage(deps({ fileSize: async () => IMAGE_MAX_BYTES + 1, readFile, warn }))).resolves.toBeNull()
    expect(readFile).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/10 MB/))
  })

  it('accepts exactly 10 MB', async () => {
    await expect(pickImage(deps({ fileSize: async () => IMAGE_MAX_BYTES }))).resolves.toMatch(/^data:image\/png/)
  })

  it('refuses a file type it does not support', async () => {
    const warn = vi.fn(async () => {})
    await expect(pickImage(deps({ showOpen: async () => 'C:\\a\\me.gif', warn }))).resolves.toBeNull()
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/PNG, JPG or WebP/))
  })
})
