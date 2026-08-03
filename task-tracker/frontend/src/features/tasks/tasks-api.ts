import { httpClient } from '@/shared/api/httpClient.ts';
import type { KanbanBoard, Task } from '@/shared/types/task.ts';

interface KanbanQuery { assigneeId?: string; parentId?: string | null; }

export const tasksApi = {
  getKanban(filter: KanbanQuery = {}): Promise<KanbanBoard> {
    const params = new URLSearchParams();
    if (filter.assigneeId) params.set('assigneeId', filter.assigneeId);
    if (filter.parentId === null) params.set('parentId', 'null');
    else if (typeof filter.parentId === 'string') params.set('parentId', filter.parentId);
    const qs = params.toString();
    return httpClient.get<KanbanBoard>(`/tasks/kanban${qs ? `?${qs}` : ''}`);
  },
  getTree(filter: { assigneeId?: string } = {}): Promise<{ tasks: Task[] }> {
    const params = new URLSearchParams();
    if (filter.assigneeId) params.set('assigneeId', filter.assigneeId);
    const qs = params.toString();
    return httpClient.get<{ tasks: Task[] }>(`/tasks/tree${qs ? `?${qs}` : ''}`);
  },
  getById(id: string): Promise<{ task: Task }> { return httpClient.get<{ task: Task }>(`/tasks/${id}`); },
  getAncestors(id: string): Promise<{ tasks: Task[] }> { return httpClient.get<{ tasks: Task[] }>(`/tasks/${id}/ancestors`); },
  create(input: unknown): Promise<{ task: Task }> { return httpClient.post<{ task: Task }>('/tasks', input); },
  update(id: string, input: unknown): Promise<{ task: Task }> { return httpClient.patch<{ task: Task }>(`/tasks/${id}`, input); },
  reorder(id: string, input: unknown): Promise<{ task: Task }> { return httpClient.post<{ task: Task }>(`/tasks/${id}/reorder`, input); },
  move(id: string, input: unknown): Promise<{ task: Task }> { return httpClient.post<{ task: Task }>(`/tasks/${id}/move`, input); },
  archive(id: string, expectedVersion: number): Promise<void> { return httpClient.delete<void>(`/tasks/${id}?expectedVersion=${expectedVersion}`); },
};
