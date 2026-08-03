import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/queryClient.ts';
import { tasksApi } from '../tasks-api.ts';
import type { Task } from '@/shared/types/task.ts';

interface UpdateTaskVariables {
  id: string;
  expectedVersion: number;
  patch: {
    title?: string;
    description?: string | null;
    status?: Task['status'];
    priority?: Task['priority'];
    assigneeId?: string | null;
    dueDate?: string | null;
  };
}

export function useUpdateTask() {
  const queryClient = useQueryClient();
  return useMutation<{ task: Task }, Error, UpdateTaskVariables>({
    mutationFn: ({ id, expectedVersion, patch }) =>
      tasksApi.update(id, { expectedVersion, ...patch }),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.detail(variables.id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.kanban() });
    },
  });
}
