import { useMutation, useQueryClient } from '@tanstack/react-query';
import { tasksApi } from '../tasks-api.ts';
import type { Task } from '@/shared/types/task.ts';

interface MoveTaskVariables { taskId: string; newParentId: string | null; expectedVersion: number; }

export function useMoveTask() {
  const queryClient = useQueryClient();
  return useMutation<{ task: Task }, Error, MoveTaskVariables>({
    mutationFn: ({ taskId, newParentId, expectedVersion }) => tasksApi.move(taskId, { newParentId, expectedVersion }),
    onSettled: () => { void queryClient.invalidateQueries({ predicate: (query) => Array.isArray(query.queryKey) && query.queryKey[0] === 'tasks' }); },
  });
}
