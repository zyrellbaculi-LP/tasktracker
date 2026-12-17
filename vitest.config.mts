import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@shared': resolve('src/shared'),
      '@renderer': resolve('src/renderer')
    }
  },
  test: {
    // Vitest 5 caches transformed modules on disk by default. Reused entries load
    // vitest through Vite's module runner, a second copy whose runner is never set
    // ("failed to find the runner"). It broke runs after edits 6/6 times; keep it off.
    fsModuleCache: false,
    include: ['tests/**/*.test.{ts,tsx}'],
    // Logic and DB tests run in Node; component tests opt into jsdom with a
    // `// @vitest-environment jsdom` comment at the top of the file.
    environment: 'node',
    setupFiles: ['tests/renderer/setup.ts']
  }
})
