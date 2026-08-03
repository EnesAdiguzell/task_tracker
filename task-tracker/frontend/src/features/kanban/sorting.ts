import type { Task, TaskPriority } from '@/shared/types/task.ts';

export type SortKey = 'priority' | 'dueDate' | 'title' | 'createdAt';
export type SortDirection = 'asc' | 'desc';

export interface SortCriterion {
  key: SortKey;
  direction: SortDirection;
}

const PRIORITY_RANK: Record<TaskPriority, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

export function sortTasks(tasks: readonly Task[], criteria: readonly SortCriterion[]): Task[] {
  const arr = [...tasks];
  arr.sort((a, b) => {
    for (const c of criteria) {
      const cmp = compare(a, b, c);
      if (cmp !== 0) return cmp;
    }
    return 0;
  });
  return arr;
}

function compare(a: Task, b: Task, c: SortCriterion): number {
  const raw = rawCompare(a, b, c.key);
  return c.direction === 'desc' ? -raw : raw;
}

function rawCompare(a: Task, b: Task, key: SortKey): number {
  switch (key) {
    case 'priority': return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    case 'dueDate': return nullsLast(a.dueDate, b.dueDate, (x, y) => x.localeCompare(y));
    case 'title': return a.title.localeCompare(b.title, 'tr', { sensitivity: 'base' });
    case 'createdAt': return a.createdAt.localeCompare(b.createdAt);
  }
}

function nullsLast<T>(a: T | null, b: T | null, cmp: (x: T, y: T) => number): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return cmp(a, b);
}

export const SORT_KEY_LABELS: Record<SortKey, string> = {
  priority: 'Öncelik',
  dueDate: 'Bitiş tarihi',
  title: 'Alfabetik',
  createdAt: 'Verilme tarihi',
};

export const DEFAULT_DIRECTIONS: Record<SortKey, SortDirection> = {
  priority: 'asc',
  dueDate: 'asc',
  title: 'asc',
  createdAt: 'desc',
};
