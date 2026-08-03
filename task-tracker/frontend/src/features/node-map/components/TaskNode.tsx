import { Handle, Position, type NodeProps } from '@xyflow/react';
import { useTaskDialog } from '@/features/tasks/components/TaskDialogProvider.tsx';
import { PriorityBadge } from '@/features/tasks/components/PriorityBadge.tsx';
import { cn } from '@/shared/lib/cn.ts';
import type { TaskStatus } from '@/shared/types/task.ts';
import type { TaskNodeData } from '../graph-builder.ts';

interface TaskNodeProps extends NodeProps {
  data: TaskNodeData;
}

const STATUS_STRIPE: Record<TaskStatus, string> = {
  TODO: 'bg-slate-400',
  IN_PROGRESS: 'bg-blue-500',
  DONE: 'bg-emerald-500',
};

const STATUS_LABEL_COLOR: Record<TaskStatus, string> = {
  TODO: 'text-slate-500',
  IN_PROGRESS: 'text-blue-600',
  DONE: 'text-emerald-600',
};

export function TaskNode({ data, id, selected }: TaskNodeProps): JSX.Element {
  const { task, isExpanded, isLeaf, isBeingDragged } = data;
  const { openEdit } = useTaskDialog();
  const isRoot = task.parentId === null;
  const hasAssignee = task.assigneeId !== null;

  const dispatchAction = (
    e: React.MouseEvent,
    action: 'add-child' | 'open-in-kanban' | 'archive' | 'toggle-expand',
  ): void => {
    e.stopPropagation();
    const eventName = action === 'toggle-expand' ? 'node-toggle-expand' : 'node-action';
    const detail = action === 'toggle-expand'
      ? { taskId: id }
      : { taskId: id, action };
    const event = new CustomEvent(eventName, { detail, bubbles: true });
    e.currentTarget.dispatchEvent(event);
  };

  return (
    <div
      onClick={() => !isBeingDragged && openEdit(task.id)}
      className={cn(
        'relative flex w-60 overflow-hidden rounded-lg border bg-background shadow-sm',
        'transition-all duration-150',
        !isBeingDragged && 'hover:shadow-md',
        !isBeingDragged && !isRoot && 'cursor-pointer hover:-translate-y-0.5',
        !isBeingDragged && isRoot && 'cursor-grab',
        isBeingDragged && 'opacity-70 rotate-1 cursor-grabbing shadow-lg ring-2 ring-primary/40',
        selected && !isBeingDragged && 'ring-2 ring-primary shadow-md',
        !isBeingDragged && !selected && 'hover:border-primary/50',
      )}
    >
      <div className={cn('w-1 shrink-0', STATUS_STRIPE[task.status])} />

      <div className="flex-1 min-w-0 p-3">
        <div className="mb-1.5 flex items-start justify-between gap-2 pr-16">
          <h3 className="line-clamp-2 text-sm font-medium leading-tight break-words">
            {task.title}
          </h3>
          <PriorityBadge priority={task.priority} />
        </div>

        <div className="mb-2 flex items-center justify-between gap-2 text-[10px]">
          <span className={cn('font-medium uppercase tracking-wide', STATUS_LABEL_COLOR[task.status])}>
            {task.status === 'TODO' && 'Yapılacak'}
            {task.status === 'IN_PROGRESS' && 'Devam'}
            {task.status === 'DONE' && 'Tamam'}
          </span>
          <span className="flex items-center gap-2 text-muted-foreground">
            {task.dueDate !== null && (
              <span title={`Bitiş: ${new Date(task.dueDate).toLocaleString('tr-TR')}`}>
                ⏰ {formatShortDate(task.dueDate)}
              </span>
            )}
            <span
              className={cn(
                'flex h-4 w-4 items-center justify-center rounded-full text-[9px]',
                hasAssignee ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground/50',
              )}
              title={hasAssignee ? 'Atanmış' : 'Atanmamış'}
            >
              {hasAssignee ? '👤' : '·'}
            </span>
          </span>
        </div>

        {!isLeaf && (
          <div className="mt-2 flex items-center justify-between rounded-md border border-primary/20 bg-primary/5 px-2 py-1">
            <span className="text-[11px] font-medium text-primary">
              📋 {task.childrenCount} Alt Görev
            </span>
            <button
              type="button"
              onClick={(e) => dispatchAction(e, 'toggle-expand')}
              onPointerDown={(e) => e.stopPropagation()}
              className="rounded-sm px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary hover:text-primary-foreground transition"
            >
              {isExpanded ? 'Gizle ▲' : 'Detaya İn ▼'}
            </button>
          </div>
        )}
      </div>

      <Handle
        type="target"
        position={Position.Top}
        className="!h-2 !w-2 !border-0 !bg-muted-foreground/40"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-2 !w-2 !border-0 !bg-muted-foreground/40"
      />

      {!isBeingDragged && (
        <div className="absolute top-1.5 right-1.5 z-10 flex gap-1">
          <NodeActionButton onClick={(e) => dispatchAction(e, 'add-child')} label="Alt görev ekle" variant="default">+</NodeActionButton>
          <NodeActionButton onClick={(e) => dispatchAction(e, 'open-in-kanban')} label="Kanban'da aç" variant="default">↗</NodeActionButton>
          <NodeActionButton onClick={(e) => dispatchAction(e, 'archive')} label="Arşivle" variant="destructive">✕</NodeActionButton>
        </div>
      )}
    </div>
  );
}

function NodeActionButton({
  children, onClick, label, variant,
}: {
  children: React.ReactNode;
  onClick: (e: React.MouseEvent) => void;
  label: string;
  variant: 'default' | 'destructive';
}): JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      onPointerDown={(e) => e.stopPropagation()}
      title={label}
      aria-label={label}
      className={cn(
        'flex h-5 w-5 items-center justify-center rounded border bg-background/95 shadow-sm',
        'text-[11px] leading-none transition',
        variant === 'default'
          ? 'text-muted-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary'
          : 'text-destructive hover:bg-destructive hover:text-destructive-foreground hover:border-destructive',
      )}
    >
      {children}
    </button>
  );
}

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });
}
