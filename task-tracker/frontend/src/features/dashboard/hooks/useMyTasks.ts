import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/queryClient.ts';
import { httpClient } from '@/shared/api/httpClient.ts';
import type { KanbanBoard } from '@/shared/types/task.ts';

interface KanbanResponse {
  columns: KanbanBoard;
}

/**
 * Backend /tasks/kanban `{ columns: { TODO, IN_PROGRESS, DONE } }` döner.
 * tasksApi.getKanban wrapper'ı açmıyor, doğrudan alt objeyi geri istediğimiz
 * için burada `.columns`'u açıp KanbanBoard olarak dönüyoruz.
 */
export function useMyTasks(userId: string | null): UseQueryResult<KanbanBoard> {
  return useQuery({
    queryKey: userId ? queryKeys.tasks.my(userId) : ['tasks', 'my', 'none'],
    queryFn: async () => {
      if (!userId) throw new Error('userId required');
      const res = await httpClient.get<KanbanResponse>(
        `/tasks/kanban?assigneeId=${encodeURIComponent(userId)}`,
      );
      return res.columns;
    },
    enabled: userId !== null,
  });
}
