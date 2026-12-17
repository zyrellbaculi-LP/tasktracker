/** On/off switch (PLAN 7.4, 9): a role="switch" button; the knob slides 20px with a spring. */
import { motion } from 'framer-motion'
import { useId } from 'react'

interface Props {
  label: string
  description?: string
  checked: boolean
  disabled?: boolean
  onChange(checked: boolean): void
}

export function Switch({ label, description, checked, disabled = false, onChange }: Props) {
  const id = useId()
  return (
    <div className={`flex items-center justify-between gap-4 rounded-xl border border-bd bg-sf2 px-4 py-2 ${disabled ? 'opacity-60' : ''}`}>
      <div className="min-w-0">
        <p id={`${id}-label`} className="text-[14px] leading-5 font-medium text-tx">
          {label}
        </p>
        {description && (
          <p id={`${id}-desc`} className="text-[12px] leading-4 text-mt">
            {description}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-desc` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors duration-200 ${checked ? 'border-ac bg-ac' : 'border-bd bg-sf'} disabled:cursor-not-allowed`}
      >
        <motion.span
          aria-hidden
          className={`absolute top-[3px] left-[3px] size-5 rounded-full ${checked ? 'bg-acx' : 'bg-mt'}`}
          initial={false}
          animate={{ x: checked ? 20 : 0 }}
          transition={{ type: 'spring', stiffness: 600, damping: 34 }}
        />
      </button>
    </div>
  )
}
