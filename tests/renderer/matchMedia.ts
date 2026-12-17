/**
 * A controllable window.matchMedia for jsdom (which has none). Tests flip the
 * simulated OS preferences with setSystemDark / setReducedMotion and every
 * listener fires, like Chromium does when Windows changes.
 */
type Listener = (event: { matches: boolean; media: string }) => void

const state = { dark: false, reducedMotion: false }
const listeners = new Map<string, Set<Listener>>()

const evaluate = (query: string): boolean => {
  if (query.includes('prefers-color-scheme: dark')) return state.dark
  if (query.includes('prefers-color-scheme: light')) return !state.dark
  if (query.includes('prefers-reduced-motion: reduce')) return state.reducedMotion
  return false
}

const notify = () => {
  for (const [query, set] of listeners) {
    for (const listener of set) listener({ matches: evaluate(query), media: query })
  }
}

export function setSystemDark(dark: boolean): void {
  state.dark = dark
  notify()
}

export function setReducedMotion(reduce: boolean): void {
  state.reducedMotion = reduce
  notify()
}

export function resetMatchMedia(): void {
  state.dark = false
  state.reducedMotion = false
  listeners.clear()
  window.matchMedia = (query: string) => {
    const set = listeners.get(query) ?? new Set<Listener>()
    listeners.set(query, set)
    const mql = {
      media: query,
      get matches() {
        return evaluate(query)
      },
      onchange: null,
      addEventListener: (_type: string, listener: Listener) => set.add(listener),
      removeEventListener: (_type: string, listener: Listener) => set.delete(listener),
      addListener: (listener: Listener) => set.add(listener),
      removeListener: (listener: Listener) => set.delete(listener),
      dispatchEvent: () => true
    }
    return mql as unknown as MediaQueryList
  }
}
