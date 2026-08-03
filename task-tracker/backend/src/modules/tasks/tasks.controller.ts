import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/async-handler.js';
import { UnauthorizedError } from '../../common/errors/index.js';
import { toTaskDto } from './tasks.mapper.js';
import type { TasksService } from './tasks.service.js';
import type { CreateTaskBody, DeleteTaskQuery, KanbanQuery, MoveTaskBody, ReorderTaskBody, TaskIdParam, UpdateTaskBody, StatusParam, BulkReorderBody } from './tasks.validation.js';

interface AuthenticatedUser { id: string; email: string; role: string; }
function requireUser(req: Request): AuthenticatedUser { if (!req.user) throw new UnauthorizedError('Authentication required'); return req.user; }

export class TasksController {
  constructor(private readonly service: TasksService) {}
  getById = asyncHandler(async (req: Request, res: Response) => { const { id } = req.params as unknown as TaskIdParam; const task = await this.service.getById(id); res.status(200).json({ task: toTaskDto(task) }); });
  listChildren = asyncHandler(async (req: Request, res: Response) => { const { id } = req.params as unknown as TaskIdParam; const tasks = await this.service.listChildren(id); res.status(200).json({ tasks: tasks.map(toTaskDto) }); });
  listSubtree = asyncHandler(async (req: Request, res: Response) => { const { id } = req.params as unknown as TaskIdParam; const tasks = await this.service.listSubtree(id); res.status(200).json({ tasks: tasks.map(toTaskDto) }); });
  listRoots = asyncHandler(async (_req: Request, res: Response) => { const tasks = await this.service.listRoots(); res.status(200).json({ tasks: tasks.map(toTaskDto) }); });

  listTree = asyncHandler(async (req: Request, res: Response) => {
    const assigneeId = typeof req.query.assigneeId === 'string' ? req.query.assigneeId : undefined;
    const tasks = await this.service.listTree(assigneeId ? { assigneeId } : {});
    res.status(200).json({ tasks: tasks.map(toTaskDto) });
  });

  listKanban = asyncHandler(async (req: Request, res: Response) => {
    const query = req.query as unknown as KanbanQuery;
    const filter: { assigneeId?: string; parentId?: string | null } = {};
    if (query.assigneeId) filter.assigneeId = query.assigneeId;
    if (query.parentId === 'null') filter.parentId = null;
    else if (typeof query.parentId === 'string') filter.parentId = query.parentId;
    const board = await this.service.getKanban(filter);
    const columns = Object.fromEntries(Object.entries(board).map(([status, tasks]) => [status, tasks.map(toTaskDto)]));
    res.status(200).json({ columns });
  });

  listAncestors = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params as unknown as TaskIdParam;
    const ancestors = await this.service.listAncestors(id);
    res.status(200).json({ tasks: ancestors.map(toTaskDto) });
  });

  create = asyncHandler(async (req: Request, res: Response) => { const body = req.body as CreateTaskBody; const actor = requireUser(req); const task = await this.service.create(body, actor.id, req.requestId); res.status(201).json({ task: toTaskDto(task) }); });
  update = asyncHandler(async (req: Request, res: Response) => { const { id } = req.params as unknown as TaskIdParam; const body = req.body as UpdateTaskBody; const actor = requireUser(req); const task = await this.service.update(id, body, actor.id, req.requestId); res.status(200).json({ task: toTaskDto(task) }); });
  move = asyncHandler(async (req: Request, res: Response) => { const { id } = req.params as unknown as TaskIdParam; const body = req.body as MoveTaskBody; const actor = requireUser(req); const task = await this.service.move(id, body, actor.id, req.requestId); res.status(200).json({ task: toTaskDto(task) }); });
  reorder = asyncHandler(async (req: Request, res: Response) => { const { id } = req.params as unknown as TaskIdParam; const body = req.body as ReorderTaskBody; const actor = requireUser(req); const task = await this.service.reorder(id, body, actor.id, req.requestId); res.status(200).json({ task: toTaskDto(task) }); });
  archive = asyncHandler(async (req: Request, res: Response) => { const { id } = req.params as unknown as TaskIdParam; const { expectedVersion } = req.query as unknown as DeleteTaskQuery; const actor = requireUser(req); await this.service.archive(id, expectedVersion, actor.id, req.requestId); res.status(204).end(); });
  bulkReorder = asyncHandler(async (req: Request, res: Response) => { const { status } = req.params as unknown as StatusParam; const body = req.body as BulkReorderBody; const actor = requireUser(req); await this.service.bulkReorder(status, body, actor.id, req.requestId); res.status(204).end(); });
}
