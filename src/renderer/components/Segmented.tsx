/**
 * Segmented control (PLAN 7.2, 7.3): a radio group whose selected pill slides
 * between options (layoutId). Arrow keys move the choice.
 */
import { motion } from 'framer-motion'
import { useId, useRef, type KeyboardEvent } from 'react'

export interface SegmentOption<T extends string> {
  value: T
  label: string
  /** Tailwind class for a coloured dot before the label. */
  dot?: string
  /** Tailwind text colour for the label. */
  text?: string
}

interface Props<T extends string> {
  value: T
  /** `target` is the option's button, e.g. to start an animation from it. */
  onChange(value: T, target?: HTMLElement): void
  options: readonly SegmentOption<T>[]
  label: string
  className?: string
  disabled?: boolean
  /** Read out with the group, e.g. why it is disabled. */
  description?: string
}

export function Segmented<T extends string>({ value, onChange, options, label, className = '', disabled = false, description }: Props<T>) {
  const pillId = useId()
  const refs = useRef(new Map<T, HTMLButtonElement>())

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    if (step === undefined) return
    event.preventDefault()
    event.stopPropagation()
    const index = options.findIndex((option) => option.value === value)
    const next = options[(index + step + options.length) % options.length]
    if (!next) return
    const button = refs.current.get(next.value)
    onChange(next.value, button)
    button?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-describedby={description ? `${pillId}-desc` : undefined}
      aria-disabled={disabled || undefined}
      onKeyDown={onKeyDown}
      className={`grid auto-cols-fr grid-flow-col gap-1 rounded-[10px] border border-bd bg-sf2 p-1 ${disabled ? 'opacity-50' : ''} ${className}`}
    >
      {description && (
        <span id={`${pillId}-desc`} className="sr-only">
          {description}
        </span>
      )}
      {options.map((option) => {
        const checked = option.value === value
        return (
          <button
            key={option.value}
            ref={(el) => {
              if (el) refs.current.set(option.value, el)
              else refs.current.delete(option.value)
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            disabled={disabled}
            tabIndex={checked ? 0 : -1}
            onClick={(event) => onChange(option.value, event.currentTarget)}
            className={`relative flex items-center justify-center gap-2 rounded-lg px-3 text-[14px] font-medium transition-colors ${option.text ?? (checked ? 'text-tx' : 'text-mt hover:text-tx')}`}
          >
            {checked && (
              <motion.span
                layoutId={pillId}
                className="absolute inset-0 rounded-lg border border-bd bg-sf shadow-sm"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            {option.dot && <span className={`relative size-2 rounded-full ${option.dot}`} aria-hidden />}
            <span className="relative">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
