/**
 * Round avatar (Phase 11, section 4), used everywhere one appears: an animal, a
 * photo, or the username's initial on the accent colour.
 */
import { describeAvatar, initialOf, type Avatar as AvatarValue } from '@shared/profile'
import { ANIMAL_SRC } from './avatars'

interface AvatarProps {
  avatar: AvatarValue
  name: string
  size: number
  /** Overrides the accessible name (e.g. "Your picture: Panda avatar"). */
  label?: string
  /** Hidden from screen readers when the surrounding control already names it. */
  decorative?: boolean
  className?: string
}

export function Avatar({ avatar, name, size, label, decorative = false, className = '' }: AvatarProps) {
  const src = avatar === null ? null : avatar.kind === 'animal' ? ANIMAL_SRC[avatar.id] : avatar.dataUrl
  return (
    <span
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label ?? describeAvatar(avatar, name) })}
      className={`gold inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-ac font-display font-bold text-acx ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.45) }}
    >
      {src ? <img src={src} alt="" draggable={false} className="h-full w-full object-cover" /> : initialOf(name)}
    </span>
  )
}
