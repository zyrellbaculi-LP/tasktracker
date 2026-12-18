/**
 * Edit a task (PLAN 10): the form's fields plus the date, so a task can move to
 * another day (not into the future), and Delete (with Undo, on Today and History).
 * A native modal <dialog>: Esc or Cancel discards the changes, and focus goes back
 * to what opened it.
 */
import { useAnimate, useReducedMotionConfig } from 'framer-motion'
import { Trash2, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { Task, TaskType } from '@shared/types'
import { parseIsoDate } from '@shared/week'
import { format } from 'date-fns'
import { FIELD, FIELD_ERROR, LABEL } from '../../components/fieldStyles'
import { TypeToggle } from '../../components/TypeToggle'
import { FUTURE_DATE, NAME_REQUIRED, SHAKE, SHAKE_MS, TITLE_PLACEHOLDER } from './formRules'
import { TitleCombobox } from './TitleCombobox'

interface Props {
  task: Task
  /** Latest allowed date (today), 'YYYY-MM-DD'. */
  maxDate: string
  onSaved(task: Task): void
  /** The parent closes the dialog, deletes the task and offers Undo. */
  onDelete(task: Task): void
  onClose(): void
}

export function EditTaskDialog({ task, maxDate, onSaved, onDelete, onClose }: Props) {
  const ids = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const [taskName, setTaskName] = useState(task.taskName)
  const [type, setType] = useState<TaskType>(task.type)
  const [title, setTitle] = useState(task.title)
  const [notes, setNotes] = useState(task.notes)
  const [date, setDate] = useState(task.date)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [shakeScope, animate] = useAnimate<HTMLDivElement>()
  const reduced = useReducedMotionConfig() ?? false

  // Open as a modal on mount; return focus to the opener on the way out.
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.showModal()
    nameRef.current?.focus()
    return () => {
      if (dialog.open) dialog.close()
      opener?.focus()
    }
  }, [])

  const save = async () => {
    if (saving) return
    if (taskName.trim() === '') {
      setError(NAME_REQUIRED)
      nameRef.current?.focus()
      if (!reduced) void animate(shakeScope.current, SHAKE, { duration: SHAKE_MS / 1000 })
      return
    }
    if (date === '' || date > maxDate) {
      setError(date === '' ? 'Choose a date' : FUTURE_DATE)
      return
    }
    setSaving(true)
    try {
      const updated = await window.api.tasks.update(task.id, { taskName, type, title, notes, date })
      onSaved(updated)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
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
      event.preventDefault()
    }
  }

  const nameInvalid = error === NAME_REQUIRED
  const errorId = `${ids}-error`

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={`${ids}-heading`}
      onClose={onClose}
      className="neon m-auto w-[440px] max-w-[calc(100vw-48px)] rounded-[18px] border border-bd bg-sf p-0 text-tx shadow-[var(--shadow-popover)] backdrop:bg-bg/70"
    >
      <form noValidate onSubmit={onSubmit} onKeyDown={onKeyDown} className="flex flex-col gap-4 p-6">
        <div className="flex items-center justify-between">
          <h2 id={`${ids}-heading`} className="glow font-display text-[22px] font-semibold">
            Edit task
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="grid size-10 place-items-center rounded-lg text-mt hover:bg-sf2 hover:text-tx"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-name`} className={LABEL}>
            Task Name
          </label>
          <div ref={shakeScope}>
            <input
              id={`${ids}-name`}
              ref={nameRef}
              value={taskName}
              onChange={(event) => {
                setTaskName(event.target.value)
                if (nameInvalid) setError(null)
              }}
              aria-required
              aria-invalid={nameInvalid}
              aria-describedby={error ? errorId : undefined}
              autoComplete="off"
              className={`${FIELD} h-11 ${nameInvalid ? FIELD_ERROR : ''}`}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className={LABEL}>Type</span>
          <TypeToggle value={type} onChange={setType} />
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
            className={`${FIELD} h-[68px] resize-none py-2.5`}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-date`} className={LABEL}>
            Date
          </label>
          <div className="relative">
            <input
              id={`${ids}-date`}
              type="date"
              value={date}
              max={maxDate}
              required
              onChange={(event) => {
                setDate(event.target.value)
                if (!nameInvalid) setError(null)
              }}
              className={`${FIELD} date-field peer h-11`}
            />
            {/^\d{4}-\d{2}-\d{2}$/.test(date) && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 flex items-center px-3.5 text-[14px] text-tx peer-focus:invisible"
              >
                {format(parseIsoDate(date), 'EEE d MMM yyyy')}
              </span>
            )}
          </div>
        </div>

        {error && (
          <p id={errorId} role="alert" className="text-[12px] font-medium text-er">
            {error}
          </p>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onDelete(task)}
            disabled={saving}
            className="mr-auto flex h-11 items-center gap-2 rounded-xl px-3 text-[14px] font-medium text-er hover:bg-sf2 disabled:opacity-70"
          >
            <Trash2 className="size-4" aria-hidden />
            Delete task
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-xl border border-bd px-4 text-[14px] font-medium text-tx hover:bg-sf2"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="gold h-11 rounded-xl bg-ac px-5 text-[14px] font-semibold text-acx transition-transform hover:-translate-y-px active:scale-[0.97] disabled:opacity-70"
          >
            Save changes
          </button>
        </div>
      </form>
    </dialog>
  )
}
