import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/queryClient.ts';
import { httpClient } from '@/shared/api/httpClient.ts';
import type { Task } from '@/shared/types/task.ts';

export function useTaskChildren(parentId: string | null): UseQueryResult<Task[]> {
  return useQuery({
    queryKey: queryKeys.tasks.children(parentId ?? ''),
    queryFn: async () => {
      if (!parentId) throw new Error('parentId is required');
      const { tasks } = await httpClient.get<{ tasks: Task[] }>(`/tasks/${parentId}/children`);
      return tasks;
    },
    enabled: parentId !== null,
    staleTime: 30_000,
  });
}
