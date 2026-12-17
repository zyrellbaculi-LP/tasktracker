import { contextBridge } from 'electron'
import type { Api } from '@shared/types'

// Sandboxed preload: only `electron` can be required here (PLAN section 3).
// The typed IPC surface (tasks, settings, data, system) is added in Phase 2.
const api: Api = Object.freeze({ ready: true as const })

contextBridge.exposeInMainWorld('api', api)
