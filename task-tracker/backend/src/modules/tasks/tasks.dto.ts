import type { TaskStatus } from '../../common/constants/task-status.enum.js';
import type { TaskDto } from './tasks.mapper.js';

export type { TaskDto } from './tasks.mapper.js';

export interface CreateTaskRequestDto {
  title: string;
  description?: string | null;
  parentId?: string | null;
  assigneeId?: string | null;
  priority?: string;
  status?: string;
  dueDate?: string | null;
}

export interface UpdateTaskRequestDto {
  expectedVersion: number;
  title?: string;
  description?: string | null;
  status?: string;
  priority?: string;
  assigneeId?: string | null;
  dueDate?: string | null;
}

export interface MoveTaskRequestDto {
  newParentId: string | null;
  expectedVersion: number;
}

export interface ReorderTaskRequestDto {
  targetStatus: TaskStatus;
  previousTaskId: string | null;
  nextTaskId: string | null;
  expectedVersion: number;
}

export interface TaskResponseDto {
  task: TaskDto;
}

export interface TaskListResponseDto {
  tasks: TaskDto[];
}

export interface KanbanBoardResponseDto {
  columns: Record<TaskStatus, TaskDto[]>;
}
