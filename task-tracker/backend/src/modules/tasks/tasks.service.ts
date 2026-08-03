import { NotFoundError } from '../../common/errors/index.js';
import { TaskPriority } from '../../common/constants/task-priority.enum.js';
import { TaskStatus, TASK_STATUSES } from '../../common/constants/task-status.enum.js';
import { TasksRepository, type KanbanFilter } from './tasks.repository.js';
import type { CreateTaskBody, MoveTaskBody, ReorderTaskBody, UpdateTaskBody, BulkReorderBody } from './tasks.validation.js';
import type { TaskEntity, TaskUpdatePatch } from './tasks.types.js';

export type KanbanBoard = Record<TaskStatus, TaskEntity[]>;

export class TasksService {
  constructor(private readonly repo: TasksRepository) {}
  async getById(id: string): Promise<TaskEntity> { const task = await this.repo.findById(id); if (!task) throw new NotFoundError('Task', id); return task; }
  async listChildren(parentId: string): Promise<TaskEntity[]> { return this.repo.findChildren(parentId); }
  async listSubtree(rootId: string): Promise<TaskEntity[]> { const subtree = await this.repo.findSubtree(rootId); if (subtree.length === 0) throw new NotFoundError('Task', rootId); return subtree; }
  async listRoots(): Promise<TaskEntity[]> { return this.repo.findRoots(); }

  async listTree(filter: { assigneeId?: string } = {}): Promise<TaskEntity[]> {
    return this.repo.findTree(filter);
  }

  async getKanban(filter: KanbanFilter): Promise<KanbanBoard> {
    const tasks = await this.repo.findKanban(filter);
    const board: KanbanBoard = TASK_STATUSES.reduce<KanbanBoard>((acc, status) => { acc[status] = []; return acc; }, {} as KanbanBoard);
    for (const task of tasks) board[task.status].push(task); return board;
  }

  async listAncestors(taskId: string): Promise<TaskEntity[]> {
    const ancestors = await this.repo.findAncestors(taskId);
    if (ancestors.length === 0) throw new NotFoundError('Task', taskId);
    return ancestors;
  }

  async create(body: CreateTaskBody, actorId: string, requestId?: string): Promise<TaskEntity> { return this.repo.create({ title: body.title, description: body.description ?? null, parentId: body.parentId ?? null, assigneeId: body.assigneeId ?? null, priority: body.priority ?? TaskPriority.MEDIUM, status: body.status ?? TaskStatus.TODO, dueDate: body.dueDate ? new Date(body.dueDate) : null, createdBy: actorId }, requestId ? { requestId } : {}); }
  async update(id: string, body: UpdateTaskBody, actorId: string, requestId?: string): Promise<TaskEntity> {
    const patch: TaskUpdatePatch = {};
    if (body.title !== undefined) patch.title = body.title; if (body.description !== undefined) patch.description = body.description; if (body.status !== undefined) patch.status = body.status; if (body.priority !== undefined) patch.priority = body.priority; if (body.assigneeId !== undefined) patch.assigneeId = body.assigneeId; if (body.dueDate !== undefined) patch.dueDate = body.dueDate ? new Date(body.dueDate) : null;
    return this.repo.update({ taskId: id, expectedVersion: body.expectedVersion, patch, actorId, ...(requestId ? { requestId } : {}) });
  }
  async move(id: string, body: MoveTaskBody, actorId: string, requestId?: string): Promise<TaskEntity> { return this.repo.move({ taskId: id, newParentId: body.newParentId, expectedVersion: body.expectedVersion, actorId, ...(requestId ? { requestId } : {}) }); }
  async reorder(id: string, body: ReorderTaskBody, actorId: string, requestId?: string): Promise<TaskEntity> { return this.repo.reorder({ taskId: id, targetStatus: body.targetStatus, previousTaskId: body.previousTaskId, nextTaskId: body.nextTaskId, expectedVersion: body.expectedVersion, actorId, ...(requestId ? { requestId } : {}) }); }
  async archive(id: string, expectedVersion: number, actorId: string, requestId?: string): Promise<void> { return this.repo.archive({ taskId: id, expectedVersion, actorId, ...(requestId ? { requestId } : {}) }); }
  async bulkReorder(status: TaskStatus, body: BulkReorderBody, actorId: string, requestId?: string): Promise<void> { return this.repo.bulkReorder({ status, orderedTaskIds: body.orderedTaskIds, expectedVersions: body.expectedVersions, actorId, ...(requestId ? { requestId } : {}) }); }
}
