import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/queryClient.ts';
import { httpClient } from '@/shared/api/httpClient.ts';
import type { Task } from '@/shared/types/task.ts';

export function useTaskRoots(): UseQueryResult<Task[]> {
  return useQuery({
    queryKey: queryKeys.tasks.roots(),
    queryFn: async () => {
      const { tasks } = await httpClient.get<{ tasks: Task[] }>('/tasks/roots');
      return tasks;
    },
    staleTime: 30_000,
  });
}
