/** A count that ticks to its new value (PLAN 9, Save: "counters tick up"). */
import { animate, useReducedMotionConfig } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'

export function AnimatedNumber({ value }: { value: number }) {
  const reduced = useReducedMotionConfig() ?? false
  const [shown, setShown] = useState(value)
  const from = useRef(value)

  useEffect(() => {
    if (reduced) {
      from.current = value
      return
    }
    const controls = animate(from.current, value, {
      duration: 0.4,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (latest) => {
        from.current = latest
        setShown(Math.round(latest))
      }
    })
    return () => controls.stop()
  }, [value, reduced])

  return <>{reduced ? value : shown}</>
}
