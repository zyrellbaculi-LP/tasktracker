/**
 * Runs the data tools (PLAN 10) from the History and Account screens: one at a
 * time, with a toast for the result. The native dialogs live in the main process;
 * a cancelled dialog shows nothing, and a restore reloads the window itself.
 */
import { useState } from 'react'
import { useToast } from '../components/Toast'

export type DataTool = 'backup' | 'restore' | 'exportWeekXlsx' | 'exportWeekPdf' | 'exportAllXlsx'

const fileName = (path: string) => path.split(/[\\/]/).pop() ?? path

/** Electron wraps errors from the main process: "Error invoking remote method 'x': Error: why". */
const reason = (error: unknown) =>
  (error instanceof Error ? error.message : String(error)).replace(/^Error invoking remote method '[^']*': (?:\w*Error: )?/, '')

export function useDataTools() {
  const { show } = useToast()
  const [busy, setBusy] = useState<DataTool | null>(null)

  const revealAction = (path: string) => ({
    label: 'Show in folder',
    onClick: () => void window.api.data.showInFolder(path)
  })

  async function run(tool: DataTool, weekKey = ''): Promise<void> {
    if (busy) return
    setBusy(tool)
    try {
      const { data } = window.api
      switch (tool) {
        case 'restore':
          await data.restore()
          return
        case 'backup': {
          const path = await data.backup()
          if (path) show({ message: `Backup saved: ${fileName(path)}`, action: revealAction(path) })
          return
        }
        default: {
          const path =
            tool === 'exportAllXlsx'
              ? await data.exportAllXlsx()
              : tool === 'exportWeekXlsx'
                ? await data.exportWeekXlsx(weekKey)
                : await data.exportWeekPdf(weekKey)
          if (path) show({ message: `Saved ${fileName(path)}`, action: revealAction(path) })
        }
      }
    } catch (error) {
      const what = tool === 'restore' ? 'Restore' : tool === 'backup' ? 'Backup' : 'Export'
      show({ message: `${what} failed: ${reason(error)}` })
    } finally {
      setBusy(null)
    }
  }

  /** Props for a tool's button: busy while it runs, and every tool disabled meanwhile. */
  const buttonProps = (tool: DataTool) => ({
    disabled: busy !== null,
    'aria-busy': busy === tool ? true : undefined
  })

  return { run, busy, buttonProps }
}
