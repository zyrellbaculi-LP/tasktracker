/**
 * Account and onboarding's "Upload photo" (Phase 11, section 3.3): a native open
 * dialog, then the file as a data URL for the renderer's crop dialog. The crop
 * produces the 256x256 PNG that is actually saved.
 */
import { extname } from 'node:path'

export const IMAGE_MAX_BYTES = 10 * 1024 * 1024

const MIME_BY_EXTENSION: Readonly<Record<string, string>> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp'
}

export const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp'] as const

export interface PickImageDeps {
  /** The chosen file's path, or null if cancelled. */
  showOpen(): Promise<string | null>
  fileSize(path: string): Promise<number>
  readFile(path: string): Promise<Uint8Array>
  /** Tells the user why a file was refused. */
  warn(message: string): Promise<void>
}

export async function pickImage(deps: PickImageDeps): Promise<string | null> {
  const path = await deps.showOpen()
  if (path === null) return null
  const mime = MIME_BY_EXTENSION[extname(path).toLowerCase()]
  if (!mime) {
    await deps.warn('Choose a PNG, JPG or WebP picture.')
    return null
  }
  if ((await deps.fileSize(path)) > IMAGE_MAX_BYTES) {
    await deps.warn('That picture is too large. Choose one under 10 MB.')
    return null
  }
  const bytes = await deps.readFile(path)
  return `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`
}
