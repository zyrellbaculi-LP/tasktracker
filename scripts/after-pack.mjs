/**
 * electron-builder afterPack: `electronDist` copies Electron's whole folder, which
 * includes default_app.asar (Electron's demo app). TaskTracker runs from app.asar,
 * so drop it from what ships.
 */
import { rm } from 'node:fs/promises'
import { join } from 'node:path'

export default async function afterPack(context) {
  await rm(join(context.appOutDir, 'resources', 'default_app.asar'), { force: true })
}
