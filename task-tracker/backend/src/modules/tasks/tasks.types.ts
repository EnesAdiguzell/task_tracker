import { TaskPriority } from '../../common/constants/task-priority.enum.js';
import { TaskStatus } from '../../common/constants/task-status.enum.js';

export interface TaskEntity {
  readonly id: string; readonly nodeKey: string; readonly title: string;
  readonly description: string | null; readonly status: TaskStatus;
  readonly priority: TaskPriority; readonly parentId: string | null;
  readonly path: string; readonly assigneeId: string | null; readonly createdBy: string;
  readonly kanbanOrder: number; readonly dueDate: Date | null;
  readonly archivedAt: Date | null; readonly version: number;
  readonly childrenCount: number | null;
  readonly createdAt: Date; readonly updatedAt: Date;
}

export interface CreateTaskParams { title: string; description: string | null; status: TaskStatus; priority: TaskPriority; parentId: string | null; assigneeId: string | null; dueDate: Date | null; createdBy: string; }
export interface TaskUpdatePatch { title?: string; description?: string | null; status?: TaskStatus; priority?: TaskPriority; assigneeId?: string | null; dueDate?: Date | null; }
export interface UpdateTaskParams { taskId: string; expectedVersion: number; patch: TaskUpdatePatch; actorId: string; requestId?: string; }
export interface MoveTaskParams { taskId: string; newParentId: string | null; expectedVersion: number; actorId: string; requestId?: string; }
export interface ArchiveTaskParams { taskId: string; expectedVersion: number; actorId: string; requestId?: string; }
