/**
 * Title input with autocomplete from previous titles (PLAN 7.2, 10): suggestions
 * below the input, arrow keys move, Enter accepts, Esc closes. Follows the ARIA
 * combobox pattern with a listbox popup.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import type { TaskType } from '@shared/types'
import { FIELD, LABEL } from '../../components/fieldStyles'

interface Props {
  value: string
  onChange(value: string): void
  type: TaskType
  placeholder: string
}

export function TitleCombobox({ value, onChange, type, placeholder }: Props) {
  const id = useId()
  const listId = `${id}-list`
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const latest = useRef(0)

  // Look up suggestions for what is typed; an older answer never replaces a newer one.
  useEffect(() => {
    const prefix = value.trim()
    const request = ++latest.current
    if (prefix === '') return
    window.api.tasks.titleSuggestions(prefix, type).then(
      (found) => {
        if (request !== latest.current) return
        // Hide a suggestion that is exactly what is already typed.
        setSuggestions(found.filter((title) => title !== value))
        setActive(-1)
      },
      () => {
        if (request === latest.current) setSuggestions([])
      }
    )
  }, [value, type])

  // Nothing is suggested for a blank title (the last answer may still be in state).
  const shown = value.trim() === '' ? [] : suggestions
  const expanded = open && shown.length > 0

  const accept = (title: string) => {
    onChange(title)
    setOpen(false)
    setActive(-1)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (shown.length === 0) return
      event.preventDefault()
      setOpen(true)
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((current) => (current + step + shown.length) % shown.length)
      return
    }
    if (!expanded) return
    if (event.key === 'Enter' && !event.ctrlKey && active >= 0) {
      event.preventDefault()
      accept(shown[active] ?? value)
    } else if (event.key === 'Escape') {
      // Close the list only: the dialog this may sit in stays open.
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      setActive(-1)
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={LABEL}>
        Title
      </label>
      <div className="relative">
        <input
          id={id}
          role="combobox"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={expanded && active >= 0 ? `${id}-opt-${active}` : undefined}
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          onChange={(event) => {
            onChange(event.target.value)
            setOpen(true)
          }}
          onKeyDown={onKeyDown}
          onBlur={() => setOpen(false)}
          className={`${FIELD} h-11`}
        />
        {expanded && (
          <ul
            id={listId}
            role="listbox"
            aria-label="Previous titles"
            className="absolute inset-x-0 top-[calc(100%+6px)] z-20 max-h-64 overflow-auto rounded-xl border border-bd bg-sf p-1 shadow-[var(--shadow-popover)]"
          >
            {shown.map((title, index) => (
              <li
                key={title}
                id={`${id}-opt-${index}`}
                role="option"
                aria-selected={index === active}
                // mousedown, not click: the input must not blur first and close the list.
                onMouseDown={(event) => {
                  event.preventDefault()
                  accept(title)
                }}
                onMouseEnter={() => setActive(index)}
                className={`cursor-pointer truncate rounded-lg px-3 py-2 text-[14px] ${index === active ? 'bg-sf2 text-tx' : 'text-mt'}`}
              >
                {title}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
