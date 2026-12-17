/**
 * Course | Assignment segmented control (PLAN 7.2). A radio group: the selected
 * pill slides between options (layoutId), arrow keys move the choice.
 */
import { motion } from 'framer-motion'
import { useId, useRef, type KeyboardEvent } from 'react'
import type { TaskType } from '@shared/types'

import { TASK_TYPES as ORDER, TYPE_LABELS } from '../lib/taskType'
const DOT: Record<TaskType, string> = { course: 'bg-co', assignment: 'bg-as' }

interface Props {
  value: TaskType
  onChange(value: TaskType): void
  label?: string
}

export function TypeToggle({ value, onChange, label = 'Type' }: Props) {
  const pillId = useId()
  const refs = useRef<Partial<Record<TaskType, HTMLButtonElement | null>>>({})

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    if (step === undefined) return
    event.preventDefault()
    const next = ORDER[(ORDER.indexOf(value) + step + ORDER.length) % ORDER.length] ?? value
    onChange(next)
    refs.current[next]?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="grid h-11 grid-cols-2 gap-1 rounded-[10px] border border-bd bg-sf2 p-1"
    >
      {ORDER.map((type) => {
        const checked = type === value
        return (
          <button
            key={type}
            ref={(el) => {
              refs.current[type] = el
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(type)}
            className={`relative flex items-center justify-center gap-2 rounded-lg text-[14px] font-medium transition-colors ${checked ? 'text-tx' : 'text-mt hover:text-tx'}`}
          >
            {checked && (
              <motion.span
                layoutId={pillId}
                className="absolute inset-0 rounded-lg border border-bd bg-sf shadow-sm"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            <span className={`relative size-2 rounded-full ${DOT[type]}`} aria-hidden />
            <span className="relative">{TYPE_LABELS[type]}</span>
          </button>
        )
      })}
    </div>
  )
}
