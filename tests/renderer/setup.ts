// Shared test setup. Hooks are registered synchronously, with static imports and no
// top-level await: a hook registered after an await can land after Vitest has
// finished collecting the file, which fails as "failed to find the current suite".
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { MotionGlobalConfig } from 'framer-motion'
import { afterEach, beforeEach } from 'vitest'
import { installDialogPolyfill } from './dialogPolyfill'
import { resetMatchMedia } from './matchMedia'

// Component tests opt into jsdom per file; logic and DB tests run in Node.
const isDom = typeof window !== 'undefined'

// jsdom can't run real animations; finish every animation instantly.
MotionGlobalConfig.skipAnimations = true
if (isDom) installDialogPolyfill()

beforeEach(() => {
  if (isDom) resetMatchMedia()
})

afterEach(() => {
  if (!isDom) return
  cleanup()
  localStorage.clear()
  document.documentElement.className = ''
})
