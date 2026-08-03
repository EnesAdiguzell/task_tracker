import { useCallback, useMemo, useState } from 'react';
import { DndContext, DragOverlay, PointerSensor, KeyboardSensor, useSensor, useSensors, pointerWithin, rectIntersection, type CollisionDetection, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { KanbanColumn } from './components/KanbanColumn.tsx';
import { KanbanCard } from './components/KanbanCard.tsx';
import { ConflictDialog } from './components/ConflictDialog.tsx';
import { useKanbanBoard } from '@/features/tasks/hooks/useKanbanBoard.ts';
import { useReorderTask } from '@/features/tasks/hooks/useReorderTask.ts';
import { useBulkReorderColumn } from '@/features/tasks/hooks/useBulkReorderColumn.ts';
import { useKanbanSearch } from './KanbanSearchContext.tsx';
import { useAssignees } from '@/features/tasks/hooks/useAssignees.ts';
import { ApiError } from '@/shared/api/errors.ts';
import { TASK_STATUSES, type KanbanBoard as KanbanBoardData, type Task, type TaskStatus } from '@/shared/types/task.ts';
import { sortTasks, type SortCriterion } from './sorting.ts';

interface KanbanBoardProps { parentId: string | null; }

export function KanbanBoardPage({ parentId }: KanbanBoardProps): JSX.Element {
  const { data: board, isLoading, error } = useKanbanBoard({ parentId });
  const reorderMutation = useReorderTask();
  const bulkReorderMutation = useBulkReorderColumn();
  const { query: searchQuery } = useKanbanSearch();
  const { data: assignees } = useAssignees();

  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const collisionDetection: CollisionDetection = useCallback((args) => {
    const pointerCollisions = pointerWithin(args);
    if (pointerCollisions.length > 0) return pointerCollisions;
    return rectIntersection(args);
  }, []);

  const matchingAssigneeIds = useMemo((): Set<string | null> | null => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    if (q === '') return null;
    const matches = new Set<string | null>();
    for (const a of assignees) { if (a.label.toLocaleLowerCase('tr-TR').includes(q)) matches.add(a.id); }
    return matches.size > 0 ? matches : null;
  }, [assignees, searchQuery]);

  const columns = board?.columns;

  const filteredColumns = useMemo(() => {
    if (!columns) return null;
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    if (q === '') return columns;
    const filter = (t: Task): boolean => {
      if (t.title.toLocaleLowerCase('tr-TR').includes(q)) return true;
      if (t.description !== null && t.description.toLocaleLowerCase('tr-TR').includes(q)) return true;
      if (matchingAssigneeIds && matchingAssigneeIds.has(t.assigneeId)) return true;
      return false;
    };
    return { TODO: columns.TODO.filter(filter), IN_PROGRESS: columns.IN_PROGRESS.filter(filter), DONE: columns.DONE.filter(filter) } as KanbanBoardData['columns'];
  }, [columns, searchQuery, matchingAssigneeIds]);

  const taskById = useMemo(() => {
    const map = new Map<string, Task>();
    if (!filteredColumns) return map;
    for (const status of TASK_STATUSES) for (const task of filteredColumns[status]) map.set(task.id, task);
    return map;
  }, [filteredColumns]);

  const handleDragStart = (event: DragStartEvent): void => {
    const task = taskById.get(String(event.active.id));
    if (task) setActiveTask(task);
  };

  const handleDragEnd = (event: DragEndEvent): void => {
    setActiveTask(null);
    if (!filteredColumns) return;
    const { active, over } = event;
    if (!over) return;
    const activeId = String(active.id); const task = taskById.get(activeId); if (!task) return;
    const target = resolveDropTarget(over.id, over.data.current, filteredColumns); if (!target) return;

    if (task.status === target.status) {
      const currentIndex = filteredColumns[task.status].findIndex((t) => t.id === activeId);
      if (currentIndex === target.index) return;
      if (target.index > currentIndex) target.index -= 1;
    }

    reorderMutation.mutate(
      { taskId: task.id, expectedVersion: task.version, targetStatus: target.status, targetIndex: target.index, sourceStatus: task.status },
      { onError: (err) => { if (err instanceof ApiError && err.isVersionConflict) setConflictOpen(true); } }
    );
  };

  const handleApplySort = (status: TaskStatus, criteria: SortCriterion[]): void => {
    if (!columns) return; const currentTasks = columns[status]; if (currentTasks.length < 2) return;
    const sorted = sortTasks(currentTasks, criteria);
    const isNoop = sorted.every((t, i) => t.id === currentTasks[i]?.id); if (isNoop) return;

    const expectedVersions: Record<string, number> = {};
    for (const t of currentTasks) expectedVersions[t.id] = t.version;

    bulkReorderMutation.mutate(
      { status, orderedTaskIds: sorted.map((t) => t.id), expectedVersions, originalTasks: currentTasks },
      { onError: (err) => { if (err instanceof ApiError && err.isVersionConflict) setConflictOpen(true); } }
    );
  };

  if (isLoading) return <div className="flex h-full items-center justify-center text-muted-foreground">Yükleniyor…</div>;
  if (error !== null || !filteredColumns) return <div className="p-6 text-destructive">Kanban yüklenemedi: {error instanceof Error ? error.message : 'Bilinmeyen hata'}</div>;

  const totalFiltered = filteredColumns.TODO.length + filteredColumns.IN_PROGRESS.length + filteredColumns.DONE.length;

  return (
    <div className="flex h-full flex-col">
      {searchQuery.trim().length > 0 && <div className="shrink-0 border-b bg-muted/30 px-4 py-2 text-xs text-muted-foreground">Bu kapsamda "{searchQuery}" için {totalFiltered} sonuç</div>}
      <DndContext sensors={sensors} collisionDetection={collisionDetection} onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDragCancel={() => setActiveTask(null)}>
        <div className="min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
          <div className="flex h-full min-w-max gap-4 p-4">
            {TASK_STATUSES.map((status) => (
              <KanbanColumn key={status} status={status} tasks={filteredColumns[status]} parentId={parentId} onApplySort={handleApplySort} sortDisabled={bulkReorderMutation.isPending} />
            ))}
          </div>
        </div>
        <DragOverlay dropAnimation={{ duration: 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }}>
          {activeTask !== null && <KanbanCard task={activeTask} isOverlay />}
        </DragOverlay>
      </DndContext>
      <ConflictDialog open={conflictOpen} onDismiss={() => setConflictOpen(false)} />
    </div>
  );
}

function resolveDropTarget(overId: string | number, overData: Record<string, unknown> | undefined, columns: KanbanBoardData['columns']): { status: TaskStatus; index: number } | null {
  const type = overData?.type; const status = overData?.status;
  if (type === 'column' && typeof status === 'string' && isTaskStatus(status)) return { status, index: columns[status].length };
  if (type === 'task' && typeof status === 'string' && isTaskStatus(status)) {
    const column = columns[status]; const idx = column.findIndex((t) => t.id === String(overId));
    if (idx === -1) return null; return { status, index: idx };
  }
  return null;
}
function isTaskStatus(value: string): value is TaskStatus { return (TASK_STATUSES as readonly string[]).includes(value); }
