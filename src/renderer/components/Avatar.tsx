/** Round avatar: the profile picture, or the username's initial on the accent colour. */
interface AvatarProps {
  name: string
  src: string | null
  size: number
}

export function Avatar({ name, src, size }: AvatarProps) {
  const initial = name.trim().charAt(0).toUpperCase() || 'U'
  return (
    <span
      aria-hidden="true"
      className="gold inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-ac font-semibold text-acx"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
    >
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : initial}
    </span>
  )
}
