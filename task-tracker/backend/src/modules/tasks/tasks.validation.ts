import { z } from 'zod';
import { TaskPriority } from '../../common/constants/task-priority.enum.js';
import { TaskStatus } from '../../common/constants/task-status.enum.js';

const isoDate = z.string().datetime({ offset: true });

export const createTaskBodySchema = z.object({ title: z.string().trim().min(1).max(200), description: z.string().trim().max(5000).nullable().optional(), parentId: z.string().uuid().nullable().optional(), assigneeId: z.string().uuid().nullable().optional(), priority: z.nativeEnum(TaskPriority).optional(), status: z.nativeEnum(TaskStatus).optional(), dueDate: isoDate.nullable().optional() }).strict();
export const updateTaskBodySchema = z.object({ expectedVersion: z.number().int().positive(), title: z.string().trim().min(1).max(200).optional(), description: z.string().trim().max(5000).nullable().optional(), status: z.nativeEnum(TaskStatus).optional(), priority: z.nativeEnum(TaskPriority).optional(), assigneeId: z.string().uuid().nullable().optional(), dueDate: isoDate.nullable().optional() }).strict().refine((data) => Object.keys(data).some((k) => k !== 'expectedVersion'), { message: 'At least one updatable field must be provided' });
export const moveTaskBodySchema = z.object({ newParentId: z.string().uuid().nullable(), expectedVersion: z.number().int().positive() }).strict();
export const reorderTaskBodySchema = z.object({ targetStatus: z.nativeEnum(TaskStatus), previousTaskId: z.string().uuid().nullable(), nextTaskId: z.string().uuid().nullable(), expectedVersion: z.number().int().positive() }).strict();
export const deleteTaskQuerySchema = z.object({ expectedVersion: z.coerce.number().int().positive() }).strict();
export const taskIdParamSchema = z.object({ id: z.string().uuid() }).strict();
export const statusParamSchema = z.object({ status: z.nativeEnum(TaskStatus) }).strict();
export const bulkReorderBodySchema = z.object({ orderedTaskIds: z.array(z.string().uuid()).min(1).max(1000), expectedVersions: z.record(z.string().uuid(), z.number().int().positive()) }).strict().refine((data) => data.orderedTaskIds.every((id) => data.expectedVersions[id] !== undefined), { message: 'expectedVersions must include an entry for every task id' });

export const kanbanQuerySchema = z.object({
  assigneeId: z.string().uuid().optional(),
  parentId: z.union([z.string().uuid(), z.literal('null')]).optional(),
}).strict();

export type CreateTaskBody = z.infer<typeof createTaskBodySchema>;
export type UpdateTaskBody = z.infer<typeof updateTaskBodySchema>;
export type MoveTaskBody = z.infer<typeof moveTaskBodySchema>;
export type ReorderTaskBody = z.infer<typeof reorderTaskBodySchema>;
export type DeleteTaskQuery = z.infer<typeof deleteTaskQuerySchema>;
export type TaskIdParam = z.infer<typeof taskIdParamSchema>;
export type StatusParam = z.infer<typeof statusParamSchema>;
export type BulkReorderBody = z.infer<typeof bulkReorderBodySchema>;
export type KanbanQuery = z.infer<typeof kanbanQuerySchema>;
