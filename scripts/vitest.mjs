/**
 * Runs Vitest from the project folder with an uppercase drive letter. On Windows a
 * working folder spelled c:\… (as VS Code opens it) makes Vitest load two copies
 * of itself, and every test file fails with "Vitest failed to find the runner".
 */
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'

const root = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase())
const cli = join(root, 'node_modules', 'vitest', 'vitest.mjs')
const { status } = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], { cwd: root, stdio: 'inherit' })
process.exit(status ?? 1)
