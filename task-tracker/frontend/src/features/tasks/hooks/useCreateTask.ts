import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/queryClient.ts';
import { tasksApi } from '../tasks-api.ts';
import type { Task, TaskPriority, TaskStatus } from '@/shared/types/task.ts';

interface CreateTaskVariables {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  parentId?: string | null;
  assigneeId?: string | null;
  dueDate?: string | null;
}

export function useCreateTask() {
  const queryClient = useQueryClient();
  return useMutation<{ task: Task }, Error, CreateTaskVariables>({
    mutationFn: (input) => tasksApi.create(input),
    onSuccess: () => {
      // Tüm tasks.* observer'ları refetch (kanban, tree, roots, detail...)
      void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all() });
    },
  });
}
