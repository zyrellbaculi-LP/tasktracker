import { useEffect, useState } from 'react'

/**
 * Runs `load` whenever it changes (memoise it with useCallback) and returns its
 * latest answer. The previous answer stays until the next one arrives; an
 * answer that arrives after a newer load started is dropped.
 */
export function useLoaded<T>(load: () => Promise<T>): T | undefined {
  const [data, setData] = useState<T>()
  useEffect(() => {
    let current = true
    load().then(
      (result) => {
        if (current) setData(result)
      },
      (error: unknown) => console.error(error)
    )
    return () => {
      current = false
    }
  }, [load])
  return data
}
