import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DndContext, DragOverlay, PointerSensor, useSensor, useSensors,
  closestCorners,
  type DragStartEvent, type DragEndEvent, type DragCancelEvent,
} from '@dnd-kit/core';
import {
  SortableContext, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useDroppable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { useAuth } from '@/features/auth/AuthContext.tsx';
import { useMyTasks } from '@/features/dashboard/hooks/useMyTasks.ts';
import { useAdvanceTaskStatus } from '@/features/dashboard/hooks/useAdvanceTaskStatus.ts';
import { useTaskDialog } from '@/features/tasks/components/TaskDialogProvider.tsx';
import { PriorityBadge } from '@/features/tasks/components/PriorityBadge.tsx';
import { cn } from '@/shared/lib/cn.ts';
import type { Task, TaskStatus } from '@/shared/types/task.ts';

type DashboardStatus = 'TODO' | 'IN_PROGRESS';

export function DashboardPage(): JSX.Element {
  const navigate = useNavigate();
  const { user, status: authStatus } = useAuth();
  const userId = user?.id ?? null;
  const { data: board, isLoading, error } = useMyTasks(userId);
  const advance = useAdvanceTaskStatus();
  const { openEdit } = useTaskDialog();

  const todoTasks = board?.TODO ?? [];
  const inProgressTasks = board?.IN_PROGRESS ?? [];

  const [activeTask, setActiveTask] = useState<Task | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const findTask = (id: string): Task | null =>
    todoTasks.find((t) => t.id === id) ?? inProgressTasks.find((t) => t.id === id) ?? null;

  const getContainer = (id: string): DashboardStatus | null => {
    if (id === 'TODO' || id === 'IN_PROGRESS') return id;
    if (todoTasks.some((t) => t.id === id)) return 'TODO';
    if (inProgressTasks.some((t) => t.id === id)) return 'IN_PROGRESS';
    return null;
  };

  const handleDragStart = (e: DragStartEvent): void => {
    const task = findTask(String(e.active.id));
    setActiveTask(task);
  };

  const handleDragEnd = (e: DragEndEvent): void => {
    setActiveTask(null);
    if (!e.over) return;
    const activeId = String(e.active.id);
    const overId = String(e.over.id);
    const activeContainer = getContainer(activeId);
    const overContainer = getContainer(overId);
    if (!activeContainer || !overContainer) return;
    if (activeContainer === overContainer) return; // aynı kolon → no-op
    const task = findTask(activeId);
    if (!task) return;
    advance.mutate({ task, targetStatus: overContainer });
  };

  const handleDragCancel = (_e: DragCancelEvent): void => {
    setActiveTask(null);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Merhaba{user?.fullName ? `, ${user.fullName.split(' ')[0]}` : ''} 👋
        </h1>
        <p className="text-sm text-muted-foreground">
          Sana atanan görevleri ve hızlı erişim panellerini buradan yönetebilirsin.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        <QuickLinkCard
          title="Kanban Panosu"
          description="Görevleri sürükle-bırak ile yönet"
          icon="📋"
          onClick={() => navigate('/kanban')}
        />
        <QuickLinkCard
          title="Node Map"
          description="Görev ağacını hiyerarşik olarak gör"
          icon="🗺"
          onClick={() => navigate('/node-map')}
        />
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Görevlerim</h2>
          {authStatus === 'loading' && (
            <span className="text-xs text-muted-foreground">Kullanıcı yükleniyor…</span>
          )}
          {authStatus === 'anonymous' && (
            <span className="text-xs text-destructive">Oturum bilgisi yok</span>
          )}
        </div>

        {isLoading && userId !== null && (
          <div className="text-sm text-muted-foreground">Yükleniyor…</div>
        )}
        {error !== null && (
          <div className="text-sm text-destructive">
            Görevler yüklenemedi: {error.message}
          </div>
        )}

        {board !== undefined && (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <TaskColumn
                id="TODO"
                title="Yeni Görevler"
                accent="blue"
                tasks={todoTasks}
                actionLabel="Başla — devam ediyor'a taşı"
                onCardClick={(t) => openEdit(t.id)}
                onAdvance={(t) => advance.mutate({ task: t })}
                isAdvancing={advance.isPending}
                emptyMessage="Yeni görev yok — her şey yolunda 🎉"
              />
              <TaskColumn
                id="IN_PROGRESS"
                title="Devam Ediyor"
                accent="amber"
                tasks={inProgressTasks}
                actionLabel="Tamamla — bitti olarak işaretle"
                onCardClick={(t) => openEdit(t.id)}
                onAdvance={(t) => advance.mutate({ task: t })}
                isAdvancing={advance.isPending}
                emptyMessage="Aktif görev yok"
              />
            </div>
            <DragOverlay>
              {activeTask ? (
                <MyTaskCardVisual
                  task={activeTask}
                  actionLabel=""
                  disabled
                  isOverlay
                />
              ) : null}
            </DragOverlay>
          </DndContext>
        )}
      </section>

      {advance.error && (
        <div className="fixed bottom-4 right-4 z-50 rounded-md border border-destructive bg-destructive/10 px-4 py-2 text-sm text-destructive shadow-lg">
          {advance.error.message}
        </div>
      )}
    </div>
  );
}

export default DashboardPage;

/* ---------- Quick link ---------- */

function QuickLinkCard({ title, description, icon, onClick }: {
  title: string; description: string; icon: string; onClick: () => void;
}): JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group flex items-start gap-4 rounded-lg border bg-background p-4 text-left shadow-sm',
        'transition hover:border-primary/50 hover:shadow-md',
      )}
    >
      <div className="text-3xl">{icon}</div>
      <div className="flex-1">
        <div className="font-medium group-hover:text-primary">{title}</div>
        <div className="text-xs text-muted-foreground">{description}</div>
      </div>
      <div className="text-muted-foreground opacity-0 transition group-hover:opacity-100">→</div>
    </button>
  );
}

/* ---------- Column ---------- */

const ACCENT_STYLES: Record<'blue' | 'amber', { header: string; badge: string; ring: string }> = {
  blue: { header: 'text-blue-600', badge: 'bg-blue-100 text-blue-700', ring: 'ring-blue-400/60' },
  amber: { header: 'text-amber-600', badge: 'bg-amber-100 text-amber-700', ring: 'ring-amber-400/60' },
};

interface TaskColumnProps {
  id: DashboardStatus;
  title: string;
  accent: 'blue' | 'amber';
  tasks: readonly Task[];
  actionLabel: string;
  onCardClick: (task: Task) => void;
  onAdvance: (task: Task) => void;
  isAdvancing: boolean;
  emptyMessage: string;
}

function TaskColumn({
  id, title, accent, tasks, actionLabel, onCardClick, onAdvance, isAdvancing, emptyMessage,
}: TaskColumnProps): JSX.Element {
  const style = ACCENT_STYLES[accent];
  const { setNodeRef, isOver } = useDroppable({ id });
  const taskIds = tasks.map((t) => t.id);

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'rounded-lg border bg-muted/20 p-3 transition',
        isOver && `ring-2 ${style.ring}`,
      )}
    >
      <div className="mb-2 flex items-center justify-between">
        <h3 className={cn('text-sm font-semibold uppercase tracking-wide', style.header)}>
          {title}
        </h3>
        <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', style.badge)}>
          {tasks.length}
        </span>
      </div>
      <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
        {tasks.length === 0 ? (
          <div className={cn(
            'rounded-md border border-dashed bg-background p-4 text-center text-xs text-muted-foreground',
            'min-h-[80px] flex items-center justify-center',
            isOver && 'border-solid ' + (accent === 'blue' ? 'border-blue-400' : 'border-amber-400'),
          )}>
            {emptyMessage}
          </div>
        ) : (
          <div className="space-y-2 min-h-[40px]">
            {tasks.map((task) => (
              <MyTaskCard
                key={task.id}
                task={task}
                actionLabel={actionLabel}
                onClick={() => onCardClick(task)}
                onAdvance={() => onAdvance(task)}
                disabled={isAdvancing}
              />
            ))}
          </div>
        )}
      </SortableContext>
    </div>
  );
}

/* ---------- Card (sortable) ---------- */

interface MyTaskCardProps {
  task: Task;
  actionLabel: string;
  onClick: () => void;
  onAdvance: () => void;
  disabled: boolean;
}

function MyTaskCard({ task, actionLabel, onClick, onAdvance, disabled }: MyTaskCardProps): JSX.Element {
  const {
    setNodeRef, attributes, listeners, transform, transition, isDragging,
  } = useSortable({
    id: task.id,
    transition: { duration: 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
  };

  const handleAdvance = (e: React.MouseEvent): void => {
    e.stopPropagation();
    if (disabled) return;
    onAdvance();
  };

  const handleClick = (e: React.MouseEvent): void => {
    if (isDragging) return;
    onClick();
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={handleClick}
      onKeyDown={(e) => { if (e.key === 'Enter') onClick(); }}
      role="button"
      tabIndex={0}
      className={cn(
        'relative flex items-start gap-3 rounded-md border bg-background p-3 shadow-sm select-none',
        'cursor-grab active:cursor-grabbing transition hover:border-primary/50 hover:shadow-md',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
      )}
    >
      <MyTaskCardBody task={task} actionLabel={actionLabel} onAdvance={handleAdvance} disabled={disabled} />
    </div>
  );
}

/** Overlay için sortable olmayan görsel klon. */
function MyTaskCardVisual({ task, actionLabel, disabled }: {
  task: Task; actionLabel: string; disabled: boolean; isOverlay?: boolean;
}): JSX.Element {
  return (
    <div className={cn(
      'relative flex items-start gap-3 rounded-md border bg-background p-3',
      'shadow-xl ring-2 ring-primary/50 rotate-1',
    )}>
      <MyTaskCardBody task={task} actionLabel={actionLabel} onAdvance={() => {}} disabled={disabled} />
    </div>
  );
}

function MyTaskCardBody({ task, actionLabel, onAdvance, disabled }: {
  task: Task;
  actionLabel: string;
  onAdvance: (e: React.MouseEvent) => void;
  disabled: boolean;
}): JSX.Element {
  return (
    <>
      <button
        type="button"
        onClick={onAdvance}
        onPointerDown={(e) => e.stopPropagation()}
        disabled={disabled}
        title={actionLabel}
        aria-label={actionLabel}
        className={cn(
          'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2',
          'border-muted-foreground/30 text-muted-foreground transition',
          'hover:border-emerald-500 hover:bg-emerald-500 hover:text-white',
          disabled && 'cursor-wait opacity-50',
        )}
      >
        ✓
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="line-clamp-2 text-sm font-medium leading-tight">{task.title}</div>
          <PriorityBadge priority={task.priority} />
        </div>
        <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
          {task.dueDate !== null && (
            <span title={new Date(task.dueDate).toLocaleString('tr-TR')}>
              ⏰ {new Date(task.dueDate).toLocaleDateString('tr-TR')}
            </span>
          )}
          {(task.childrenCount ?? 0) > 0 && (
            <span>📋 {task.childrenCount} alt</span>
          )}
        </div>
      </div>
    </>
  );
}
