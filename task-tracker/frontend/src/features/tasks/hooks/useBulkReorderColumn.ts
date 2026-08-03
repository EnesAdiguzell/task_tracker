import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/queryClient.ts';
import { httpClient } from '@/shared/api/httpClient.ts';
import type { KanbanBoard, Task, TaskStatus } from '@/shared/types/task.ts';

interface BulkReorderVariables {
  status: TaskStatus;
  orderedTaskIds: string[];
  expectedVersions: Record<string, number>;
  originalTasks: Task[];
}

interface MutationContext {
  previousBoard: KanbanBoard | null;
}

export function useBulkReorderColumn() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, BulkReorderVariables, MutationContext>({
    mutationFn: async (vars) => {
      await httpClient.post<void>(`/tasks/columns/${vars.status}/bulk-reorder`, {
        orderedTaskIds: vars.orderedTaskIds,
        expectedVersions: vars.expectedVersions,
      });
    },
    onMutate: async (vars) => {
      const key = queryKeys.tasks.kanban();
      await queryClient.cancelQueries({ queryKey: key });
      const previousBoard = queryClient.getQueryData<KanbanBoard>(key) ?? null;

      if (previousBoard) {
        const orderMap = new Map(vars.orderedTaskIds.map((id, i) => [id, i]));
        const nextColumn = [...previousBoard.columns[vars.status]]
          .sort((a, b) => {
            const ai = orderMap.get(a.id) ?? Number.MAX_SAFE_INTEGER;
            const bi = orderMap.get(b.id) ?? Number.MAX_SAFE_INTEGER;
            return ai - bi;
          })
          .map((t) => ({ ...t, version: t.version + 1 }));

        queryClient.setQueryData<KanbanBoard>(key, {
          columns: { ...previousBoard.columns, [vars.status]: nextColumn },
        });
      }
      return { previousBoard };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previousBoard) {
        queryClient.setQueryData(queryKeys.tasks.kanban(), ctx.previousBoard);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.kanban() });
    },
  });
}
