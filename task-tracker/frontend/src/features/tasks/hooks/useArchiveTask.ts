import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/queryClient.ts';
import { tasksApi } from '../tasks-api.ts';

interface ArchiveVariables {
  id: string;
  expectedVersion: number;
}

export function useArchiveTask() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, ArchiveVariables>({
    mutationFn: ({ id, expectedVersion }) => tasksApi.archive(id, expectedVersion),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all() });
    },
  });
}
