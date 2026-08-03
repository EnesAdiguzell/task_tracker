export type TaskOperation = 'INSERT' | 'UPDATE' | 'DELETE';

export interface TaskEventPayload {
  readonly op: TaskOperation;
  readonly taskId: string;
  readonly path: string;
  readonly status: string;
  readonly assignee: string | null;
  readonly version: number;
  readonly at: number;
}

export function isTaskEventPayload(value: unknown): value is TaskEventPayload {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    (v.op === 'INSERT' || v.op === 'UPDATE' || v.op === 'DELETE') &&
    typeof v.taskId === 'string' &&
    typeof v.path === 'string' &&
    typeof v.status === 'string' &&
    (v.assignee === null || typeof v.assignee === 'string') &&
    typeof v.version === 'number' &&
    typeof v.at === 'number'
  );
}
