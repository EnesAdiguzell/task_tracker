import { Link } from 'react-router-dom';
import type { Task } from '@/shared/types/task.ts';
import { cn } from '@/shared/lib/cn.ts';

interface BreadcrumbProps { ancestors: Task[]; }

export function Breadcrumb({ ancestors }: BreadcrumbProps): JSX.Element {
  return (
    <nav aria-label="Konum" className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
      <Link to="/kanban" className="rounded-md px-2 py-1 hover:bg-muted hover:text-foreground">Kök Görevler</Link>
      {ancestors.map((task, idx) => {
        const isLast = idx === ancestors.length - 1;
        return (
          <div key={task.id} className="flex items-center gap-1">
            <span aria-hidden className="text-muted-foreground/60">/</span>
            {isLast ? (
              <span aria-current="page" className="rounded-md bg-muted px-2 py-1 font-medium text-foreground">{task.title}</span>
            ) : (
              <Link to={`/kanban/${task.id}`} className={cn('rounded-md px-2 py-1 hover:bg-muted hover:text-foreground')}>{task.title}</Link>
            )}
          </div>
        );
      })}
    </nav>
  );
}
