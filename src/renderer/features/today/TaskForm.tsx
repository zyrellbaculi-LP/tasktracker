/**
 * "Log a task" form (PLAN 7.2). Task Name is required: an empty one shakes the
 * field and saves nothing. Ctrl+Enter saves from any field; Enter alone never
 * does. The last-used type is remembered on this computer. The fields live in the
 * shared draft (./draft), so they survive a switch to another screen.
 */
import { useAnimate, useReducedMotionConfig } from 'framer-motion'
import { CalendarDays, Check } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { Task, TaskType } from '@shared/types'
import { FIELD, FIELD_ERROR, LABEL } from '../../components/fieldStyles'
import { TypeToggle } from '../../components/TypeToggle'
import { dateChipLabel } from '../../lib/format'
import { parseIsoDate } from '@shared/week'
import { useTaskDraft } from './draft'
import { LAST_TYPE_KEY, NAME_REQUIRED, SAVED_MS, SHAKE, SHAKE_MS, TITLE_PLACEHOLDER, type TaskDraft } from './formRules'
import { TitleCombobox } from './TitleCombobox'

interface Props {
  today: string
  onSaved(task: Task): void
  /** Set by Ctrl+N: focus Task Name, then report it done. */
  focusName: boolean
  onNameFocused(): void
}

export function TaskForm({ today, onSaved, focusName, onNameFocused }: Props) {
  const ids = useId()
  const [draft, setDraft] = useTaskDraft()
  const { taskName, type, title, notes } = draft
  const edit = (patch: Partial<TaskDraft>) => setDraft((current) => ({ ...current, ...patch }))
  const setTaskName = (value: string) => edit({ taskName: value })
  const setTitle = (value: string) => edit({ title: value })
  const setNotes = (value: string) => edit({ notes: value })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const [shakeScope, animate] = useAnimate<HTMLDivElement>()
  const reduced = useReducedMotionConfig() ?? false

  useEffect(() => {
    if (!focusName) return
    nameRef.current?.focus()
    onNameFocused()
  }, [focusName, onNameFocused])

  useEffect(() => {
    if (!saved) return
    const timer = setTimeout(() => setSaved(false), SAVED_MS)
    return () => clearTimeout(timer)
  }, [saved])

  const chooseType = (next: TaskType) => {
    edit({ type: next })
    localStorage.setItem(LAST_TYPE_KEY, next)
  }

  const save = async () => {
    if (saving) return
    if (taskName.trim() === '') {
      setError(NAME_REQUIRED)
      nameRef.current?.focus()
      if (!reduced) void animate(shakeScope.current, SHAKE, { duration: SHAKE_MS / 1000 })
      return
    }
    setSaving(true)
    try {
      const task = await window.api.tasks.create({ taskName, type, title, notes })
      // Keep the type for the next task; clear the rest.
      edit({ taskName: '', title: '', notes: '' })
      setError(null)
      setSaved(true)
      nameRef.current?.focus()
      onSaved(task)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setSaving(false)
    }
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    void save()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.defaultPrevented) return
    if (event.ctrlKey) {
      event.preventDefault()
      void save()
    } else if (event.target instanceof HTMLInputElement) {
      // Plain Enter in a text field must not submit (PLAN 10: Ctrl+Enter saves).
      event.preventDefault()
    }
  }

  const nameId = `${ids}-name`
  const errorId = `${ids}-error`

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      onKeyDown={onKeyDown}
      aria-labelledby={`${ids}-heading`}
      className="neon flex w-[440px] shrink-0 flex-col gap-3.5 overflow-auto rounded-[18px] border border-bd bg-sf p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id={`${ids}-heading`} className="glow font-display text-[22px] font-semibold">
          Log a task
        </h2>
        <span className="inline-flex h-8 items-center gap-2 rounded-full border border-bd bg-sf2 px-3 text-[12px] font-medium text-mt">
          <CalendarDays className="size-3.5" aria-hidden />
          {dateChipLabel(parseIsoDate(today))}
        </span>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={nameId} className={LABEL}>
          Task Name
        </label>
        <div ref={shakeScope}>
          <input
            id={nameId}
            ref={nameRef}
            value={taskName}
            onChange={(event) => {
              setTaskName(event.target.value)
              if (error) setError(null)
            }}
            placeholder="e.g. Storyboard revisions"
            aria-required
            aria-invalid={error !== null}
            aria-describedby={error ? errorId : undefined}
            autoComplete="off"
            className={`${FIELD} h-11 ${error ? FIELD_ERROR : ''}`}
          />
        </div>
        {error && (
          <p id={errorId} className="text-[12px] font-medium text-er">
            {error}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <span className={LABEL}>
          Type
        </span>
        <TypeToggle value={type} onChange={chooseType} />
      </div>

      <TitleCombobox value={title} onChange={setTitle} type={type} placeholder={TITLE_PLACEHOLDER[type]} />

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${ids}-notes`} className={LABEL}>
          Notes <span className="font-normal text-mt">(optional)</span>
        </label>
        <textarea
          id={`${ids}-notes`}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Links, file paths, anything to remember"
          className={`${FIELD} h-[68px] resize-none py-2.5`}
        />
      </div>

      <div className="mt-auto flex flex-col items-center gap-2">
        <button
          type="submit"
          disabled={saving}
          className="gold flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-ac text-[15px] font-semibold text-acx transition-transform duration-200 hover:-translate-y-px active:scale-[0.97] disabled:opacity-70"
        >
          {saved ? (
            <>
              <Check className="size-4" aria-hidden />
              Saved
            </>
          ) : (
            'Save task'
          )}
        </button>
        <p className="text-[12px] text-mt">
          or press <kbd className="font-sans font-semibold">Ctrl + Enter</kbd>
        </p>
      </div>
    </form>
  )
}
