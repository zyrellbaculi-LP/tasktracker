/**
 * Types shared by the main process, the preload and the renderer.
 * The full `Api` (tasks, settings, data, system) arrives in Phase 2 (PLAN section 6).
 */
export type TaskType = 'course' | 'assignment'

export interface Api {
  /** Placeholder until Phase 2 wires the IPC handlers. */
  readonly ready: true
}
