import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/queryClient.ts';
import { tasksApi } from '../tasks-api.ts';
import type { Task } from '@/shared/types/task.ts';

export function useTask(taskId: string | null): UseQueryResult<Task> {
  return useQuery({
    queryKey: queryKeys.tasks.detail(taskId ?? ''),
    queryFn: async () => {
      if (!taskId) throw new Error('taskId is required');
      const { task } = await tasksApi.getById(taskId);
      return task;
    },
    enabled: taskId !== null,
    staleTime: 0,
  });
}
