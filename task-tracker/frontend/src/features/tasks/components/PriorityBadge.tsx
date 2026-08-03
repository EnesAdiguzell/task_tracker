import { cn } from '@/shared/lib/cn.ts';
import { TASK_PRIORITY_LABELS, type TaskPriority } from '@/shared/types/task.ts';

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  LOW: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  MEDIUM: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  HIGH: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  CRITICAL: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200',
};

export function PriorityBadge({ priority }: { priority: TaskPriority }): JSX.Element {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium', PRIORITY_STYLES[priority])}>
      {TASK_PRIORITY_LABELS[priority]}
    </span>
  );
}
