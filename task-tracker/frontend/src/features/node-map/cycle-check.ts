import type { Task } from '@/shared/types/task.ts';

export function wouldCreateCycle(sourceTask: Task, targetTask: Task | null): boolean {
  if (targetTask === null) return false;
  if (targetTask.id === sourceTask.id) return true;
  return targetTask.path === sourceTask.path || targetTask.path.startsWith(`${sourceTask.path}.`);
}

export function isNoopMove(sourceTask: Task, targetParentId: string | null): boolean {
  return sourceTask.parentId === targetParentId;
}
