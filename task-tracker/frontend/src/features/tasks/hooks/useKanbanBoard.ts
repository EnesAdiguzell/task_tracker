import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/queryClient.ts';
import { tasksApi } from '../tasks-api.ts';
import type { KanbanBoard } from '@/shared/types/task.ts';

interface UseKanbanBoardOptions { parentId: string | null; assigneeId?: string; }

export function useKanbanBoard(options: UseKanbanBoardOptions): UseQueryResult<KanbanBoard> {
  return useQuery({
    queryKey: queryKeys.tasks.kanban(options.parentId),
    queryFn: () => tasksApi.getKanban({ parentId: options.parentId, ...(options.assigneeId ? { assigneeId: options.assigneeId } : {}) }),
  });
}
