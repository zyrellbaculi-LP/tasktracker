/**
 * One toast at a time, bottom centre, inverted colours (PLAN 7.2). Closes itself
 * after about 3.2s, or 5s when it has an action (Undo); never while the mouse is
 * over it or keyboard focus is inside it. A new toast replaces the current one.
 */
import { motion, useReducedMotionConfig } from 'framer-motion'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

export interface ToastOptions {
  message: string
  action?: { label: string; onClick(): void }
}

interface ToastContextValue {
  show(options: ToastOptions): void
}

export const TOAST_MS = 3200
export const TOAST_ACTION_MS = 5000

const ToastContext = createContext<ToastContextValue | null>(null)

interface Current extends ToastOptions {
  id: number
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Current | null>(null)
  const [hovered, setHovered] = useState(false)
  const nextId = useRef(0)
  const reduced = useReducedMotionConfig() ?? false

  const show = useCallback((options: ToastOptions) => {
    nextId.current += 1
    setHovered(false)
    setToast({ ...options, id: nextId.current })
  }, [])

  // (Re)start the timer for each toast, and again whenever the mouse leaves it.
  useEffect(() => {
    if (!toast || hovered) return
    const timer = setTimeout(() => setToast(null), toast.action ? TOAST_ACTION_MS : TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast, hovered])

  const value = useMemo(() => ({ show }), [show])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center"
      >
        {toast && (
          <motion.div
            key={toast.id}
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onFocus={() => setHovered(true)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setHovered(false)
            }}
            className="pointer-events-auto flex w-[340px] items-center gap-3 rounded-xl bg-tx px-4 py-3 text-[14px] text-bg shadow-[var(--shadow-toast)]"
          >
            <span className="flex-1">{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick()
                  setHovered(false)
                  setToast(null)
                }}
                className="rounded-md px-2 py-1 text-[14px] font-semibold underline-offset-2 hover:underline"
              >
                {toast.action.label}
              </button>
            )}
          </motion.div>
        )}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext)
  if (!value) throw new Error('useToast must be used inside ToastProvider')
  return value
}
