import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/queryClient.ts';
import { tasksApi } from '../tasks-api.ts';
import type { KanbanBoard, Task, TaskStatus } from '@/shared/types/task.ts';

export interface ReorderVariables {
  taskId: string;
  expectedVersion: number;
  targetStatus: TaskStatus;
  targetIndex: number;
  sourceStatus: TaskStatus;
}

interface MutationContext {
  previousBoardKey: readonly unknown[] | null;
  previousBoard: KanbanBoard | null;
}

export function useReorderTask() {
  const queryClient = useQueryClient();

  return useMutation<{ task: Task }, Error, ReorderVariables, MutationContext>({
    mutationFn: async (vars) => {
      const board = queryClient.getQueryData<KanbanBoard>(queryKeys.tasks.kanban());
      const { previousTaskId, nextTaskId } = computeNeighbors(board, vars.taskId, vars.targetStatus, vars.targetIndex);
      return tasksApi.reorder(vars.taskId, {
        targetStatus: vars.targetStatus,
        previousTaskId,
        nextTaskId,
        expectedVersion: vars.expectedVersion,
      });
    },
    onMutate: async (vars) => {
      const key = queryKeys.tasks.kanban();
      await queryClient.cancelQueries({ queryKey: key });
      const previousBoard = queryClient.getQueryData<KanbanBoard>(key) ?? null;
      if (previousBoard) {
        const next = applyReorderLocally(previousBoard, vars);
        queryClient.setQueryData<KanbanBoard>(key, next);
      }
      return { previousBoardKey: key, previousBoard };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previousBoard && ctx.previousBoardKey) {
        queryClient.setQueryData(ctx.previousBoardKey, ctx.previousBoard);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.kanban() });
    },
  });
}

function computeNeighbors(board: KanbanBoard | undefined, taskId: string, targetStatus: TaskStatus, targetIndex: number) {
  if (!board) return { previousTaskId: null, nextTaskId: null };
  const targetColumn = board.columns[targetStatus].filter((t) => t.id !== taskId);
  const previousTask = targetIndex > 0 ? targetColumn[targetIndex - 1] : null;
  const nextTask = targetIndex < targetColumn.length ? targetColumn[targetIndex] : null;
  return {
    previousTaskId: previousTask?.id ?? null,
    nextTaskId: nextTask?.id ?? null,
  };
}

function applyReorderLocally(board: KanbanBoard, vars: ReorderVariables): KanbanBoard {
  const columns: Record<TaskStatus, Task[]> = {
    TODO: [...board.columns.TODO],
    IN_PROGRESS: [...board.columns.IN_PROGRESS],
    DONE: [...board.columns.DONE],
  };
  const sourceList = columns[vars.sourceStatus];
  const idx = sourceList.findIndex((t) => t.id === vars.taskId);
  if (idx === -1) return board;
  const [moved] = sourceList.splice(idx, 1);
  if (!moved) return board;
  const updated: Task = { ...moved, status: vars.targetStatus, version: moved.version + 1 };
  const targetList = columns[vars.targetStatus];
  const clampedIndex = Math.max(0, Math.min(vars.targetIndex, targetList.length));
  targetList.splice(clampedIndex, 0, updated);
  return { columns };
}
