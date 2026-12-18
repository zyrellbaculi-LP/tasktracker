/**
 * Today's date and data for the Today screen (PLAN 7.2).
 *
 * The date is re-read every 30s and whenever the window regains focus or becomes
 * visible, which covers midnight and waking from sleep without extra IPC.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Task, TypeCounts } from '@shared/types'
import { parseIsoDate, toIsoDate, weekKey, weekRange } from '@shared/week'

export const CLOCK_CHECK_MS = 30_000

/** Local 'YYYY-MM-DD' for today, kept current; `recheck` reads the clock now. */
export function useTodayClock(): { today: string; recheck(): void } {
  const [today, setToday] = useState(() => toIsoDate(new Date()))
  const recheck = useCallback(() => setToday(toIsoDate(new Date())), [])

  useEffect(() => {
    const check = recheck
    const timer = setInterval(check, CLOCK_CHECK_MS)
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [recheck])

  return { today, recheck }
}

/** Local 'YYYY-MM-DD' for today, kept current. */
export function useTodayIso(): string {
  return useTodayClock().today
}

export interface TodayData {
  /** False until the first load finishes. */
  loaded: boolean
  tasks: Task[]
  /** Counts for every day of today's ISO week. */
  weekCounts: Record<string, TypeCounts>
  weekKey: string
  reload(): Promise<void>
}

export function useTodayData(today: string): TodayData {
  const [state, setState] = useState<{ tasks: Task[]; weekCounts: Record<string, TypeCounts>; loaded: boolean }>({
    tasks: [],
    weekCounts: {},
    loaded: false
  })
  const latest = useRef(0)
  const key = weekKey(parseIsoDate(today))

  const reload = useCallback(async () => {
    const request = ++latest.current
    const { start, end } = weekRange(key)
    const [tasks, weekCounts] = await Promise.all([
      window.api.tasks.byDate(today),
      window.api.tasks.countsByDate(toIsoDate(start), toIsoDate(end))
    ])
    // A newer reload (or a new day) started meanwhile: its answer wins.
    if (request === latest.current) setState({ tasks, weekCounts, loaded: true })
  }, [today, key])

  useEffect(() => {
    void reload()
  }, [reload])

  return { ...state, weekKey: key, reload }
}
