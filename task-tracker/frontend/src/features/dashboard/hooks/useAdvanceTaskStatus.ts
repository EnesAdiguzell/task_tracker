import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/queryClient.ts';
import { tasksApi } from '@/features/tasks/tasks-api.ts';
import type { Task, TaskStatus } from '@/shared/types/task.ts';

interface AdvanceVariables {
  task: Task;
  /**
   * Belirtilmezse otomatik ilerleme:
   *   TODO → IN_PROGRESS, IN_PROGRESS → DONE
   * Belirtilirse task'ı doğrudan bu status'a taşır (drag-drop için).
   */
  targetStatus?: TaskStatus;
}

export function useAdvanceTaskStatus() {
  const queryClient = useQueryClient();
  return useMutation<{ task: Task }, Error, AdvanceVariables>({
    mutationFn: ({ task, targetStatus }) => {
      const nextStatus = targetStatus ?? getNextStatus(task.status);
      if (nextStatus === null) {
        return Promise.reject(new Error('Görev zaten tamamlandı'));
      }
      if (nextStatus === task.status) {
        return Promise.reject(new Error('Aynı durum — no-op'));
      }
      return tasksApi.update(task.id, {
        status: nextStatus,
        expectedVersion: task.version,
      }) as Promise<{ task: Task }>;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all() });
    },
  });
}

function getNextStatus(current: TaskStatus): TaskStatus | null {
  if (current === 'TODO') return 'IN_PROGRESS';
  if (current === 'IN_PROGRESS') return 'DONE';
  return null;
}
