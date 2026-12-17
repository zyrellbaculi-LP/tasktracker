/**
 * Input validation for everything that crosses from the renderer into the main
 * process (PLAN sections 6 and 11). The renderer is untrusted: validate here.
 */
import { z } from 'zod'
import type { SettingKey } from '@shared/types'

/** A 256x256 PNG data URL is well under this; the cap stops abuse of the settings table. */
const MAX_AVATAR_CHARS = 500_000

export const settingSchemas = {
  'profile.username': z.string().trim().min(1).max(40),
  'profile.avatar': z
    .string()
    .startsWith('data:image/png;base64,')
    .max(MAX_AVATAR_CHARS)
    .nullable(),
  'theme.palette': z.enum(['indigo', 'kyoto', 'synth']),
  'theme.mode': z.enum(['light', 'dark', 'system']),
  'behaviour.animations': z.boolean(),
  'behaviour.launchAtStartup': z.boolean(),
  'behaviour.minimiseToTray': z.boolean()
} satisfies Record<SettingKey, z.ZodType>

export const isSettingKey = (key: unknown): key is SettingKey =>
  typeof key === 'string' && Object.hasOwn(settingSchemas, key)
