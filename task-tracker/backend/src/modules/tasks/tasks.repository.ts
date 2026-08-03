import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { pool, withTransaction } from '../../db/pool.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../common/errors/index.js';
import { TaskStatus } from '../../common/constants/task-status.enum.js';
import { toTaskEntity, type TaskRow } from './tasks.mapper.js';
import type { ArchiveTaskParams, CreateTaskParams, MoveTaskParams, TaskEntity, TaskUpdatePatch, UpdateTaskParams } from './tasks.types.js';
import { KANBAN_STEP, computeKanbanOrder } from './kanban-ordering.js';

const TASK_COLUMNS_WITH_COUNT = `
  t.id, t.node_key, t.title, t.description, t.status, t.priority,
  t.parent_id, t.path::text AS path, t.assignee_id, t.created_by,
  t.kanban_order, t.due_date, t.archived_at, t.version,
  t.created_at, t.updated_at,
  COALESCE(cc.count, 0)::int AS children_count
`;

const CHILDREN_COUNT_JOIN = `
  LEFT JOIN LATERAL (
    SELECT COUNT(*)::int AS count FROM tasks c WHERE c.parent_id = t.id AND c.archived_at IS NULL
  ) cc ON TRUE
`;

const TASK_COLUMNS = `id, node_key, title, description, status, priority, parent_id, path::text AS path, assignee_id, created_by, kanban_order, due_date, archived_at, version, created_at, updated_at`;

type Runner = Pick<PoolClient, 'query'>;

export interface ReorderTaskParams { taskId: string; targetStatus: TaskStatus; previousTaskId: string | null; nextTaskId: string | null; expectedVersion: number; actorId: string; requestId?: string; }
export interface BulkReorderParams { status: TaskStatus; orderedTaskIds: readonly string[]; expectedVersions: Readonly<Record<string, number>>; actorId: string; requestId?: string; }
export interface KanbanFilter { assigneeId?: string; parentId?: string | null; }

export class TasksRepository {
  async findById(id: string, client?: PoolClient): Promise<TaskEntity | null> {
    const runner: Runner = client ?? pool;
    const { rows } = await runner.query<TaskRow>(`SELECT ${TASK_COLUMNS_WITH_COUNT} FROM tasks t ${CHILDREN_COUNT_JOIN} WHERE t.id = $1 AND t.archived_at IS NULL LIMIT 1`, [id]);
    const row = rows[0]; return row ? toTaskEntity(row) : null;
  }

  async findChildren(parentId: string, client?: PoolClient): Promise<TaskEntity[]> {
    const runner: Runner = client ?? pool;
    const { rows } = await runner.query<TaskRow>(`SELECT ${TASK_COLUMNS_WITH_COUNT} FROM tasks t ${CHILDREN_COUNT_JOIN} WHERE t.parent_id = $1 AND t.archived_at IS NULL ORDER BY t.kanban_order, t.created_at`, [parentId]);
    return rows.map(toTaskEntity);
  }

  async findSubtree(rootId: string, client?: PoolClient): Promise<TaskEntity[]> {
    const runner: Runner = client ?? pool;
    const { rows } = await runner.query<TaskRow>(`SELECT ${TASK_COLUMNS} FROM tasks WHERE path <@ (SELECT path FROM tasks WHERE id = $1 AND archived_at IS NULL) AND archived_at IS NULL ORDER BY path`, [rootId]);
    return rows.map(toTaskEntity);
  }

  async findRoots(client?: PoolClient): Promise<TaskEntity[]> {
    const runner: Runner = client ?? pool;
    const { rows } = await runner.query<TaskRow>(`SELECT ${TASK_COLUMNS_WITH_COUNT} FROM tasks t ${CHILDREN_COUNT_JOIN} WHERE t.parent_id IS NULL AND t.archived_at IS NULL ORDER BY t.created_at DESC`);
    return rows.map(toTaskEntity);
  }

  async findAncestors(taskId: string, client?: PoolClient): Promise<TaskEntity[]> {
    const runner: Runner = client ?? pool;
    const { rows } = await runner.query<TaskRow>(`SELECT ${TASK_COLUMNS_WITH_COUNT} FROM tasks t ${CHILDREN_COUNT_JOIN} WHERE t.path @> (SELECT path FROM tasks WHERE id = $1 AND archived_at IS NULL) AND t.archived_at IS NULL ORDER BY nlevel(t.path)`, [taskId]);
    return rows.map(toTaskEntity);
  }

  /**
   * Tüm canlı task'ları düz bir liste olarak döner (path sırasıyla).
   * Frontend parentId'ler üzerinden kendi ağacını inşa eder.
   * childrenCount LATERAL ile hesaplanır — tek query, tek round-trip.
   *
   * Not: assigneeId filter opsiyonel — ileride "sadece bana atananların ağacı"
   * gibi bir view eklemek istersek buradan geçer.
   */
  async findTree(filter: { assigneeId?: string } = {}, client?: PoolClient): Promise<TaskEntity[]> {
    const runner: Runner = client ?? pool;
    const params: unknown[] = [];
    const conditions: string[] = ['t.archived_at IS NULL'];
    if (filter.assigneeId) {
      params.push(filter.assigneeId);
      conditions.push(`t.assignee_id = $${params.length}`);
    }
    const { rows } = await runner.query<TaskRow>(
      `SELECT ${TASK_COLUMNS_WITH_COUNT}
         FROM tasks t
         ${CHILDREN_COUNT_JOIN}
        WHERE ${conditions.join(' AND ')}
        ORDER BY t.path`,
      params,
    );
    return rows.map(toTaskEntity);
  }

  async findKanban(filter: KanbanFilter, client?: PoolClient): Promise<TaskEntity[]> {
    const runner: Runner = client ?? pool;
    const params: unknown[] = [];
    const conditions: string[] = ['t.archived_at IS NULL'];
    if (filter.assigneeId) { params.push(filter.assigneeId); conditions.push(`t.assignee_id = $${params.length}`); }
    if (filter.parentId === null) { conditions.push(`t.parent_id IS NULL`); }
    else if (typeof filter.parentId === 'string') { params.push(filter.parentId); conditions.push(`t.parent_id = $${params.length}`); }
    const { rows } = await runner.query<TaskRow>(`SELECT ${TASK_COLUMNS_WITH_COUNT} FROM tasks t ${CHILDREN_COUNT_JOIN} WHERE ${conditions.join(' AND ')} ORDER BY t.status, t.kanban_order, t.created_at`, params);
    return rows.map(toTaskEntity);
  }

  async create(params: CreateTaskParams, ctx: { requestId?: string } = {}): Promise<TaskEntity> {
    return withTransaction<TaskEntity>(async (client) => {
      const id = randomUUID(); const nodeKey = id.replace(/-/g, '');
      let path: string;
      if (params.parentId === null) { path = nodeKey; } else {
        const parentRes = await client.query<{ path: string }>(`SELECT path::text AS path FROM tasks WHERE id = $1 AND archived_at IS NULL LIMIT 1`, [params.parentId]);
        const parent = parentRes.rows[0]; if (!parent) throw new NotFoundError('Parent task', params.parentId); path = `${parent.path}.${nodeKey}`;
      }
      const maxRes = await client.query<{ max: number | null }>(`SELECT MAX(kanban_order) AS max FROM tasks WHERE status = $1 AND archived_at IS NULL`, [params.status]);
      const currentMax = maxRes.rows[0]?.max ?? null; const kanbanOrder = currentMax === null ? 0 : currentMax + KANBAN_STEP;
      const { rows } = await client.query<TaskRow>(`INSERT INTO tasks (id, node_key, title, description, status, priority, parent_id, path, assignee_id, created_by, due_date, kanban_order) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::ltree, $9, $10, $11, $12) RETURNING ${TASK_COLUMNS}`, [id, nodeKey, params.title, params.description, params.status, params.priority, params.parentId, path, params.assigneeId, params.createdBy, params.dueDate, kanbanOrder]);
      const row = rows[0]; if (!row) throw new Error('Task INSERT returned no row'); return toTaskEntity(row);
    }, { actorId: params.createdBy, ...(ctx.requestId ? { requestId: ctx.requestId } : {}) });
  }

  async update(params: UpdateTaskParams): Promise<TaskEntity> {
    return withTransaction<TaskEntity>(async (client) => {
      const { sql: setSql, values } = buildUpdateAssignments(params.patch);
      if (values.length === 0) { const current = await this.findById(params.taskId, client); if (!current) throw new NotFoundError('Task', params.taskId); return current; }
      values.push(params.taskId, params.expectedVersion);
      const { rows, rowCount } = await client.query<TaskRow>(`UPDATE tasks SET ${setSql} WHERE id = $${values.length - 1} AND version = $${values.length} AND archived_at IS NULL RETURNING ${TASK_COLUMNS}`, values);
      if (rowCount === 0) { await this.assertMatchOrThrow(client, params.taskId, params.expectedVersion); throw new Error('Unreachable'); }
      const row = rows[0]; if (!row) throw new Error('UPDATE returned rowCount>0 but no row'); return toTaskEntity(row);
    }, { actorId: params.actorId, ...(params.requestId ? { requestId: params.requestId } : {}) });
  }

  async move(params: MoveTaskParams): Promise<TaskEntity> {
    return withTransaction<TaskEntity>(async (client) => {
      const currentRes = await client.query<TaskRow>(`SELECT ${TASK_COLUMNS} FROM tasks WHERE id = $1 AND archived_at IS NULL FOR UPDATE`, [params.taskId]);
      const currentRow = currentRes.rows[0]; if (!currentRow) throw new NotFoundError('Task', params.taskId);
      if (currentRow.version !== params.expectedVersion) throw ConflictError.versionMismatch({ resource: 'Task', id: params.taskId, expectedVersion: params.expectedVersion, actualVersion: currentRow.version });
      const current = toTaskEntity(currentRow); if (current.parentId === params.newParentId) return current;

      let newParentPath: string | null = null;
      if (params.newParentId !== null) {
        const parentRes = await client.query<{ path: string }>(`SELECT path::text AS path FROM tasks WHERE id = $1 AND archived_at IS NULL FOR SHARE`, [params.newParentId]);
        const parentRow = parentRes.rows[0]; if (!parentRow) throw new NotFoundError('Parent task', params.newParentId);
        newParentPath = parentRow.path;
        if (newParentPath === current.path || newParentPath.startsWith(`${current.path}.`)) throw new BadRequestError('Cannot move a task into itself or its descendants', { taskId: params.taskId, newParentId: params.newParentId });
      }
      const newTaskPath = newParentPath !== null ? `${newParentPath}.${current.nodeKey}` : current.nodeKey;
      await client.query(`UPDATE tasks SET path = $1::ltree || subpath(path, nlevel($2::ltree)), parent_id = CASE WHEN id = $3 THEN $4::uuid ELSE parent_id END WHERE path <@ $2::ltree`, [newTaskPath, current.path, params.taskId, params.newParentId]);
      const updatedRes = await client.query<TaskRow>(`SELECT ${TASK_COLUMNS} FROM tasks WHERE id = $1`, [params.taskId]);
      const updatedRow = updatedRes.rows[0]; if (!updatedRow) throw new Error('Task disappeared after move'); return toTaskEntity(updatedRow);
    }, { actorId: params.actorId, ...(params.requestId ? { requestId: params.requestId } : {}) });
  }

  async reorder(params: ReorderTaskParams): Promise<TaskEntity> {
    return withTransaction<TaskEntity>(async (client) => {
      const targetRes = await client.query<TaskRow>(`SELECT ${TASK_COLUMNS} FROM tasks WHERE id = $1 AND archived_at IS NULL FOR UPDATE`, [params.taskId]);
      const targetRow = targetRes.rows[0]; if (!targetRow) throw new NotFoundError('Task', params.taskId);
      if (targetRow.version !== params.expectedVersion) throw ConflictError.versionMismatch({ resource: 'Task', id: params.taskId, expectedVersion: params.expectedVersion, actualVersion: targetRow.version });
      const target = toTaskEntity(targetRow); if (params.previousTaskId === params.taskId || params.nextTaskId === params.taskId) throw new BadRequestError('Neighbor task cannot be the target itself');

      let prevOrder = await this.neighborOrder(client, params.previousTaskId, params.targetStatus);
      let nextOrder = await this.neighborOrder(client, params.nextTaskId, params.targetStatus);
      if (prevOrder !== null && nextOrder !== null && prevOrder >= nextOrder) throw new BadRequestError('Previous and next tasks are not in the expected order', { previousOrder: prevOrder, nextOrder });

      let { newOrder, requiresRebalance } = computeKanbanOrder(prevOrder, nextOrder);
      if (requiresRebalance) {
        await this.rebalanceColumn(client, params.targetStatus, params.taskId);
        prevOrder = await this.neighborOrder(client, params.previousTaskId, params.targetStatus);
        nextOrder = await this.neighborOrder(client, params.nextTaskId, params.targetStatus);
        const recomputed = computeKanbanOrder(prevOrder, nextOrder);
        if (recomputed.requiresRebalance) throw new Error('Rebalance did not create sufficient spacing');
        newOrder = recomputed.newOrder;
      }
      if (target.status === params.targetStatus && target.kanbanOrder === newOrder) return target;
      const { rows } = await client.query<TaskRow>(`UPDATE tasks SET status = $1, kanban_order = $2 WHERE id = $3 RETURNING ${TASK_COLUMNS}`, [params.targetStatus, newOrder, params.taskId]);
      const updated = rows[0]; if (!updated) throw new Error('Task disappeared during reorder'); return toTaskEntity(updated);
    }, { actorId: params.actorId, ...(params.requestId ? { requestId: params.requestId } : {}) });
  }

  async bulkReorder(params: BulkReorderParams): Promise<void> {
    return withTransaction<void>(async (client) => {
      const currentRes = await client.query<{ id: string; version: number; }>(`SELECT id, version FROM tasks WHERE status = $1 AND archived_at IS NULL FOR UPDATE`, [params.status]);
      const currentIds = new Set(currentRes.rows.map((r) => r.id));
      const currentVersions = new Map(currentRes.rows.map((r) => [r.id, r.version]));

      const requestedIds = new Set(params.orderedTaskIds);
      if (requestedIds.size !== params.orderedTaskIds.length) throw new BadRequestError('orderedTaskIds contains duplicates');
      if (requestedIds.size !== currentIds.size || params.orderedTaskIds.some((id) => !currentIds.has(id))) {
        throw new BadRequestError('Task set mismatch — refetch the column and retry', { expected: [...currentIds], received: params.orderedTaskIds });
      }

      const conflicts: Array<{ id: string; expectedVersion: number; actualVersion: number; }> = [];
      for (const id of params.orderedTaskIds) {
        const expected = params.expectedVersions[id]; const actual = currentVersions.get(id);
        if (expected === undefined || actual === undefined) continue;
        if (expected !== actual) conflicts.push({ id, expectedVersion: expected, actualVersion: actual });
      }
      if (conflicts.length > 0) throw ConflictError.versionMismatch({ resource: 'Task column', id: params.status, expectedVersion: conflicts[0]!.expectedVersion, actualVersion: conflicts[0]!.actualVersion });

      const values: unknown[] = []; const rows: string[] = [];
      params.orderedTaskIds.forEach((id, index) => { values.push(id, (index + 1) * KANBAN_STEP); rows.push(`($${values.length - 1}::uuid, $${values.length}::integer)`); });
      await client.query(`UPDATE tasks t SET kanban_order = v.new_order FROM (VALUES ${rows.join(', ')}) AS v(id, new_order) WHERE t.id = v.id AND t.kanban_order IS DISTINCT FROM v.new_order`, values);
    }, { actorId: params.actorId, ...(params.requestId ? { requestId: params.requestId } : {}) });
  }

  async archive(params: ArchiveTaskParams): Promise<void> {
    return withTransaction<void>(async (client) => {
      const rootRes = await client.query<{ version: number; path: string; archived_at: Date | null; }>(`SELECT version, path::text AS path, archived_at FROM tasks WHERE id = $1 FOR UPDATE`, [params.taskId]);
      const root = rootRes.rows[0]; if (!root || root.archived_at !== null) throw new NotFoundError('Task', params.taskId);
      if (root.version !== params.expectedVersion) throw ConflictError.versionMismatch({ resource: 'Task', id: params.taskId, expectedVersion: params.expectedVersion, actualVersion: root.version });
      await client.query(`UPDATE tasks SET archived_at = NOW() WHERE path <@ $1::ltree AND archived_at IS NULL`, [root.path]);
    }, { actorId: params.actorId, ...(params.requestId ? { requestId: params.requestId } : {}) });
  }

  private async assertMatchOrThrow(client: PoolClient, taskId: string, expectedVersion: number): Promise<never> {
    const { rows } = await client.query<{ version: number; archived_at: Date | null; }>(`SELECT version, archived_at FROM tasks WHERE id = $1`, [taskId]);
    const row = rows[0]; if (!row || row.archived_at !== null) throw new NotFoundError('Task', taskId);
    throw ConflictError.versionMismatch({ resource: 'Task', id: taskId, expectedVersion, actualVersion: row.version });
  }
  private async neighborOrder(client: PoolClient, neighborId: string | null, requiredStatus: TaskStatus): Promise<number | null> {
    if (neighborId === null) return null;
    const { rows } = await client.query<{ kanban_order: number; status: string }>(`SELECT kanban_order, status FROM tasks WHERE id = $1 AND archived_at IS NULL LIMIT 1`, [neighborId]);
    const row = rows[0]; if (!row) throw new BadRequestError('Neighbor task not found', { neighborId });
    if (row.status !== requiredStatus) throw new BadRequestError('Neighbor task is not in the target column', { neighborId, neighborStatus: row.status, targetStatus: requiredStatus });
    return row.kanban_order;
  }
  private async rebalanceColumn(client: PoolClient, status: TaskStatus, excludeTaskId: string): Promise<void> {
    await client.query(`WITH ranked AS (SELECT id, ROW_NUMBER() OVER (ORDER BY kanban_order, created_at, id) AS rn FROM tasks WHERE status = $1 AND archived_at IS NULL AND id != $2) UPDATE tasks t SET kanban_order = ranked.rn * $3 FROM ranked WHERE t.id = ranked.id AND t.kanban_order IS DISTINCT FROM (ranked.rn * $3)`, [status, excludeTaskId, KANBAN_STEP]);
  }
}

function buildUpdateAssignments(patch: TaskUpdatePatch): { sql: string; values: unknown[]; } {
  const clauses: string[] = []; const values: unknown[] = [];
  const add = (column: string, value: unknown): void => { values.push(value); clauses.push(`${column} = $${values.length}`); };
  if (patch.title !== undefined) add('title', patch.title);
  if (patch.description !== undefined) add('description', patch.description);
  if (patch.status !== undefined) add('status', patch.status);
  if (patch.priority !== undefined) add('priority', patch.priority);
  if (patch.assigneeId !== undefined) add('assignee_id', patch.assigneeId);
  if (patch.dueDate !== undefined) add('due_date', patch.dueDate);
  return { sql: clauses.join(', '), values };
}
