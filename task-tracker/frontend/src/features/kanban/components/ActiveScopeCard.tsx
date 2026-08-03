import { useTaskDialog } from '@/features/tasks/components/TaskDialogProvider.tsx';
import { PriorityBadge } from '@/features/tasks/components/PriorityBadge.tsx';
import type { Task } from '@/shared/types/task.ts';
import { cn } from '@/shared/lib/cn.ts';

interface ActiveScopeCardProps { task: Task; }

export function ActiveScopeCard({ task }: ActiveScopeCardProps): JSX.Element {
  const { openEdit } = useTaskDialog();
  return (
    <button type="button" onClick={() => openEdit(task.id)} className={cn('group flex w-full items-center gap-3 rounded-lg border bg-background px-4 py-3', 'text-left shadow-sm transition hover:border-primary/40 hover:shadow', 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary')}>
      <span aria-hidden className="text-xl">📂</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Aktif kapsam</span>
          <PriorityBadge priority={task.priority} />
        </div>
        <h2 className="truncate text-base font-semibold">{task.title}</h2>
        {task.description !== null && task.description.length > 0 && <p className="line-clamp-1 text-xs text-muted-foreground">{task.description}</p>}
      </div>
      <span aria-hidden className="text-xs text-muted-foreground group-hover:text-foreground">Düzenle →</span>
    </button>
  );
}
