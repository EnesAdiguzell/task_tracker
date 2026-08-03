import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/queryClient.ts';
import { tasksApi } from '../tasks-api.ts';
import type { Task } from '@/shared/types/task.ts';

/**
 * Node Map için tek useQuery — Kanban'ın useKanbanBoard'una simetrik.
 * Tüm canlı task'ları düz liste olarak çeker, path sırasıyla.
 * Cache invalidate → refetch → fresh — hepsi standard React Query akışı.
 */
export function useTaskTree(): UseQueryResult<Task[]> {
  return useQuery({
    queryKey: queryKeys.tasks.tree(),
    queryFn: async () => {
      const { tasks } = await tasksApi.getTree();
      return tasks;
    },
  });
}
