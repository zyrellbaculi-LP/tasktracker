/**
 * Synthwave decoration (PLAN 8.4): a magenta perspective grid across the bottom
 * 260px, scrolling towards the viewer. It stands still under reduced motion.
 */
export function SynthGrid({ moving }: { moving: boolean }) {
  return (
    <div
      data-decor="synth"
      aria-hidden="true"
      className="synth-horizon pointer-events-none fixed inset-x-0 bottom-0 z-0 h-[260px] overflow-hidden"
    >
      <div data-grid data-moving={moving} className={`synth-grid ${moving ? 'synth-grid-moving' : ''}`} />
    </div>
  )
}
