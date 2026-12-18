/**
 * The "Log a task" form's fields, kept above the screens so switching to History or
 * Account and back doesn't lose a half-typed task. Without a provider (a page
 * rendered on its own) the form keeps its own draft.
 */
import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { blankDraft, type TaskDraft } from './formRules'

type DraftState = [TaskDraft, Dispatch<SetStateAction<TaskDraft>>]

const DraftContext = createContext<DraftState | null>(null)

export function DraftProvider({ children }: { children: ReactNode }) {
  const state = useState(blankDraft)
  return <DraftContext.Provider value={state}>{children}</DraftContext.Provider>
}

export function useTaskDraft(): DraftState {
  const own = useState(blankDraft)
  return useContext(DraftContext) ?? own
}
