/**
 * Kyoto decoration (PLAN 8.4): a large blossom peeking from the bottom-left corner
 * and about 8 petals falling on a loop, behind the panels. The falling petals are
 * left out under reduced motion; the still blossom stays.
 */
import { BlossomSvg, PetalSvg } from './Blossom'
import { petalLayout } from '../../lib/petals'

const PETALS = petalLayout()

export function KyotoPetals({ moving }: { moving: boolean }) {
  return (
    <div data-decor="kyoto" aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div data-blossom="corner" className="absolute -bottom-16 -left-16 opacity-30">
        <BlossomSvg size={220} />
      </div>
      {moving &&
        PETALS.map((petal, i) => (
          <div
            key={i}
            data-petal
            className="petal-fall absolute"
            style={{
              left: `${petal.left}%`,
              top: petal.top,
              animationDuration: `${petal.duration}s`,
              animationDelay: `${petal.delay}s`,
              scale: petal.scale
            }}
          >
            <PetalSvg size={18} />
          </div>
        ))}
    </div>
  )
}
