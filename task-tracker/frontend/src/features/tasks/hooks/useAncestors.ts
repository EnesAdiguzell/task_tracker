import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/queryClient.ts';
import { tasksApi } from '../tasks-api.ts';
import type { Task } from '@/shared/types/task.ts';

export function useAncestors(taskId: string | null): UseQueryResult<Task[]> {
  return useQuery({
    queryKey: queryKeys.tasks.ancestors(taskId ?? ''),
    queryFn: async () => {
      if (!taskId) throw new Error('taskId is required');
      const { tasks } = await tasksApi.getAncestors(taskId);
      return tasks;
    },
    enabled: taskId !== null,
    staleTime: 60_000,
  });
}
