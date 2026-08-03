export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export const TASK_STATUSES: readonly TaskStatus[] = ['TODO', 'IN_PROGRESS', 'DONE'];
export const TASK_STATUS_LABELS: Record<TaskStatus, string> = { TODO: 'Yapılacak', IN_PROGRESS: 'Devam Ediyor', DONE: 'Tamamlandı' };
export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = { LOW: 'Düşük', MEDIUM: 'Orta', HIGH: 'Yüksek', CRITICAL: 'Kritik' };

export interface Task {
  id: string; title: string; description: string | null; status: TaskStatus; priority: TaskPriority;
  parentId: string | null; path: string; depth: number; assigneeId: string | null; createdBy: string;
  kanbanOrder: number; dueDate: string | null; archivedAt: string | null; version: number;
  childrenCount: number | null; createdAt: string; updatedAt: string;
}

export interface KanbanBoard { columns: Record<TaskStatus, Task[]>; }
