/**
 * Input validation for everything that crosses from the renderer into the main
 * process (PLAN sections 6 and 11). The renderer is untrusted: validate here.
 */
import { z } from 'zod'
import { cleanUsername, isAvatar, isValidUsername, type Avatar } from '@shared/profile'
import type { SettingKey } from '@shared/types'

/** Control characters stripped and trimmed; 1 to 40 characters. */
export const usernameSchema = z
  .string()
  .max(1000)
  .refine(isValidUsername, 'Enter a username of 1 to 40 characters')
  .transform(cleanUsername)

/** An animal, a PNG data URL of at most 1 MB, or null (see isAvatar). */
export const avatarSchema = z.custom<Avatar>(isAvatar, 'Invalid avatar')

export const settingSchemas = {
  'profile.username': usernameSchema,
  'profile.avatar': avatarSchema,
  'onboarding.completedAt': z.iso.datetime().nullable(),
  'theme.palette': z.enum(['indigo', 'kyoto', 'synth']),
  'theme.mode': z.enum(['light', 'dark', 'system']),
  'behaviour.animations': z.boolean(),
  'behaviour.launchAtStartup': z.boolean(),
  'behaviour.minimiseToTray': z.boolean()
} satisfies Record<SettingKey, z.ZodType>

export const isSettingKey = (key: unknown): key is SettingKey =>
  typeof key === 'string' && Object.hasOwn(settingSchemas, key)
