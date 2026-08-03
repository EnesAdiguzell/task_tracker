import { isTaskPriority } from '../../common/constants/task-priority.enum.js';
import { isTaskStatus } from '../../common/constants/task-status.enum.js';
import type { TaskEntity } from './tasks.types.js';

export interface TaskRow {
  id: string; node_key: string; title: string; description: string | null;
  status: string; priority: string; parent_id: string | null; path: string;
  assignee_id: string | null; created_by: string; kanban_order: number;
  due_date: Date | null; archived_at: Date | null; version: number;
  created_at: Date; updated_at: Date; children_count?: number | null;
}

export function toTaskEntity(row: TaskRow): TaskEntity {
  if (!isTaskStatus(row.status)) throw new Error(`Invalid task status stored in DB: ${row.status}`);
  if (!isTaskPriority(row.priority)) throw new Error(`Invalid task priority stored in DB: ${row.priority}`);
  return {
    id: row.id, nodeKey: row.node_key, title: row.title, description: row.description,
    status: row.status, priority: row.priority, parentId: row.parent_id, path: row.path,
    assigneeId: row.assignee_id, createdBy: row.created_by, kanbanOrder: row.kanban_order,
    dueDate: row.due_date, archivedAt: row.archived_at, version: row.version,
    createdAt: row.created_at, updatedAt: row.updated_at,
    childrenCount: typeof row.children_count === 'number' ? row.children_count : null,
  };
}

export interface TaskDto {
  id: string; title: string; description: string | null; status: string; priority: string;
  parentId: string | null; path: string; depth: number; assigneeId: string | null;
  createdBy: string; kanbanOrder: number; dueDate: string | null; archivedAt: string | null;
  version: number; childrenCount: number | null; createdAt: string; updatedAt: string;
}

export function toTaskDto(task: TaskEntity): TaskDto {
  return {
    id: task.id, title: task.title, description: task.description, status: task.status,
    priority: task.priority, parentId: task.parentId, path: task.path,
    depth: task.path.split('.').length - 1, assigneeId: task.assigneeId, createdBy: task.createdBy,
    kanbanOrder: task.kanbanOrder, dueDate: task.dueDate ? task.dueDate.toISOString() : null,
    archivedAt: task.archivedAt ? task.archivedAt.toISOString() : null, version: task.version,
    childrenCount: task.childrenCount, createdAt: task.createdAt.toISOString(), updatedAt: task.updatedAt.toISOString(),
  };
}
