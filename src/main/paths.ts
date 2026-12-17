import { win32 } from 'node:path'

/**
 * The database path as Account → Your data shows it: the user's AppData folder
 * becomes "%AppData%", which is shorter and keeps the Windows user name off screen.
 */
export function displayDataPath(file: string, appData: string): string {
  const root = win32.normalize(appData).replace(/\\+$/, '')
  const prefix = `${root}\\`
  return file.toLowerCase().startsWith(prefix.toLowerCase()) ? `%AppData%\\${file.slice(prefix.length)}` : file
}
