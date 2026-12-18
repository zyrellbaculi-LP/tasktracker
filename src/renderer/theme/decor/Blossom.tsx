/** Cherry blossom and petal shapes for the Kyoto themes (PLAN 8.4 geometry). */
const PETAL = 'M12 12c-2-3-2.4-6.6 0-9 2.4 2.4 2 6 0 9z'
const FALLING_PETAL = 'M12 21c-5-4-7-9-4-15 2 2 3 2 4 0 1 2 2 2 4 0 3 6 1 11-4 15z'

export function BlossomSvg({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      {[0, 72, 144, 216, 288].map((angle) => (
        <path key={angle} d={PETAL} transform={`rotate(${angle} 12 12)`} fill="var(--pt)" />
      ))}
      <circle cx="12" cy="12" r="1.6" fill="var(--ac)" />
    </svg>
  )
}

export function PetalSvg({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <path d={FALLING_PETAL} fill="var(--pt)" />
    </svg>
  )
}
