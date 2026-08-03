import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { KanbanCard } from './KanbanCard.tsx';
import { ColumnSortMenu } from './ColumnSortMenu.tsx';
import { useTaskDialog } from '@/features/tasks/components/TaskDialogProvider.tsx';
import { cn } from '@/shared/lib/cn.ts';
import { TASK_STATUS_LABELS, type Task, type TaskStatus } from '@/shared/types/task.ts';
import type { SortCriterion } from '../sorting.ts';

interface KanbanColumnProps { status: TaskStatus; tasks: Task[]; parentId: string | null; onApplySort: (status: TaskStatus, criteria: SortCriterion[]) => void; sortDisabled?: boolean; }

export function KanbanColumn({ status, tasks, parentId, onApplySort, sortDisabled = false }: KanbanColumnProps): JSX.Element {
  const { setNodeRef, isOver } = useDroppable({ id: `column:${status}`, data: { type: 'column', status } });
  const { openCreate } = useTaskDialog();
  const taskIds = tasks.map((t) => t.id);

  return (
    <div className={cn('flex h-full w-80 shrink-0 flex-col rounded-lg border bg-muted/30 transition-colors', isOver && 'ring-2 ring-primary/40 bg-primary/5')}>
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 rounded-t-lg border-b bg-muted/60 backdrop-blur-sm px-3 py-2.5">
        <h2 className="text-sm font-semibold">{TASK_STATUS_LABELS[status]}<span className="ml-2 text-xs font-normal text-muted-foreground">{tasks.length}</span></h2>
        <div className="flex items-center gap-1">
          <ColumnSortMenu disabled={sortDisabled || tasks.length < 2} onApply={(criteria) => onApplySort(status, criteria)} />
          <button type="button" onClick={() => openCreate({ status, parentId })} className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-background hover:text-foreground transition">+ Yeni</button>
        </div>
      </div>
      <div ref={setNodeRef} className="flex-1 space-y-2 overflow-y-auto p-3">
        <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => <KanbanCard key={task.id} task={task} />)}
        </SortableContext>
        {tasks.length === 0 && <div className="flex h-24 items-center justify-center rounded-md border-2 border-dashed border-muted text-xs text-muted-foreground">Görev yok</div>}
      </div>
    </div>
  );
}
