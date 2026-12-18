import { useCallback } from 'react'
import type { Task } from '@shared/types'
import { useToast } from '../../components/Toast'

/**
 * Deletes a task (soft delete) and offers Undo in a toast. Shared by Today's cards
 * and the edit dialog on Today and History; `reload` refreshes the screen.
 */
export function useDeleteTask(reload: () => unknown) {
  const { show } = useToast()
  return useCallback(
    async (task: Task) => {
      await window.api.tasks.remove(task.id)
      await reload()
      show({
        message: 'Task deleted',
        action: {
          label: 'Undo',
          onClick: () => {
            void window.api.tasks
              .restore(task.id)
              .then(reload)
              .then(() => show({ message: 'Task restored' }))
          }
        }
      })
    },
    [reload, show]
  )
}
