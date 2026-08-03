import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useNavigate } from 'react-router-dom';
import { PriorityBadge } from '@/features/tasks/components/PriorityBadge.tsx';
import { useTaskDialog } from '@/features/tasks/components/TaskDialogProvider.tsx';
import { useArchiveTask } from '@/features/tasks/hooks/useArchiveTask.ts';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog.tsx';
import { cn } from '@/shared/lib/cn.ts';
import type { Task } from '@/shared/types/task.ts';

interface KanbanCardProps {
  task: Task;
  isOverlay?: boolean;
}

export function KanbanCard({ task, isOverlay = false }: KanbanCardProps): JSX.Element {
  const {
    attributes, listeners, setNodeRef, transform, transition, isDragging,
  } = useSortable({
    id: task.id,
    data: { type: 'task', status: task.status },
    transition: { duration: 250, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  });

  const { openEdit, openCreate } = useTaskDialog();
  const navigate = useNavigate();
  const archiveTask = useArchiveTask();
  const [confirmArchive, setConfirmArchive] = useState(false);

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const hasChildren = (task.childrenCount ?? 0) > 0;

  const handleCardClick = (): void => {
    if (isOverlay || isDragging) return;
    openEdit(task.id);
  };

  const handleDrillDown = (e: React.MouseEvent): void => {
    e.stopPropagation();
    navigate(`/kanban/${task.id}`);
  };

  /**
   * `+` → önce bu task'ın scope'una drill et, sonra create dialog aç.
   * Böylece dialog kaydettiğinde kullanıcı zaten yeni task'ın parent
   * scope'unda oluyor → yeni oluşan alt görev anında listede beliriyor.
   */
  const handleAddChild = (e: React.MouseEvent): void => {
    e.stopPropagation();
    navigate(`/kanban/${task.id}`);
    openCreate({ parentId: task.id });
  };

  const handleArchive = (e: React.MouseEvent): void => {
    e.stopPropagation();
    setConfirmArchive(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Enter') {
      e.preventDefault();
      openEdit(task.id);
    }
  };

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        {...attributes}
        {...listeners}
        onClick={handleCardClick}
        onKeyDown={handleKeyDown}
        role="button"
        tabIndex={0}
        className={cn(
          'relative flex h-32 flex-col justify-between rounded-md border bg-background p-3 shadow-sm',
          'select-none cursor-grab active:cursor-grabbing',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          'transition-shadow',
          isDragging && !isOverlay && 'opacity-30',
          isOverlay && 'shadow-xl ring-2 ring-primary/50 rotate-1',
        )}
      >
        {/* Aksiyon butonları — hep görünür */}
        {!isOverlay && (
          <div className="absolute top-1.5 right-1.5 z-10 flex gap-1">
            <KanbanActionButton onClick={handleAddChild} label="Alt görev ekle" variant="default">+</KanbanActionButton>
            <KanbanActionButton onClick={handleDrillDown} label="Detaya in (drill down)" variant="default">↗</KanbanActionButton>
            <KanbanActionButton onClick={handleArchive} label="Arşivle" variant="destructive">✕</KanbanActionButton>
          </div>
        )}

        {/* Üst blok */}
        <div className="min-w-0 pr-20">
          <div className="mb-1 flex items-start justify-between gap-2">
            <h3 className="line-clamp-2 text-sm font-medium leading-tight break-words">
              {task.title}
            </h3>
            <PriorityBadge priority={task.priority} />
          </div>
          {task.description !== null && task.description.length > 0 && (
            <p className={cn(
              'text-xs text-muted-foreground break-words',
              hasChildren ? 'line-clamp-1' : 'line-clamp-2',
            )}>
              {task.description}
            </p>
          )}
        </div>

        {/* Alt blok */}
        <div className="mt-auto space-y-1.5">
          {hasChildren && !isOverlay && (
            <div className="flex items-center justify-between rounded-md border border-primary/20 bg-primary/5 px-2 py-1">
              <span className="text-[11px] font-medium text-primary">
                📋 {task.childrenCount} Alt Görev
              </span>
              <button
                type="button"
                onClick={handleDrillDown}
                onPointerDown={(e) => e.stopPropagation()}
                className="rounded-sm px-1.5 py-0.5 text-[11px] font-medium text-primary hover:bg-primary hover:text-primary-foreground transition"
              >
                Detaya İn →
              </button>
            </div>
          )}

          {task.dueDate !== null && (
            <div className="flex items-center justify-end text-[10px] text-muted-foreground">
              <span title={`Bitiş: ${new Date(task.dueDate).toLocaleString('tr-TR')}`}>
                ⏰ Bitiş: {new Date(task.dueDate).toLocaleDateString('tr-TR')}
              </span>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmArchive}
        title="Görevi arşivle"
        message={`"${task.title}" ve altındaki tüm görevler arşivlenecek. Bu işlem geri alınamaz.`}
        confirmLabel="Arşivle"
        variant="destructive"
        busy={archiveTask.isPending}
        onCancel={() => setConfirmArchive(false)}
        onConfirm={async () => {
          try {
            await archiveTask.mutateAsync({ id: task.id, expectedVersion: task.version });
            setConfirmArchive(false);
          } catch { setConfirmArchive(false); }
        }}
      />
    </>
  );
}

function KanbanActionButton({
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
