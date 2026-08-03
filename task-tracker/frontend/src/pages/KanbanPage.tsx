import { useParams } from 'react-router-dom';
import { KanbanBoardPage } from '@/features/kanban/KanbanBoard.tsx';
import { Breadcrumb } from '@/features/kanban/components/Breadcrumb.tsx';
import { ActiveScopeCard } from '@/features/kanban/components/ActiveScopeCard.tsx';
import { useAncestors } from '@/features/tasks/hooks/useAncestors.ts';

export function KanbanPage(): JSX.Element {
  const { parentId: rawParentId } = useParams<{ parentId?: string }>();
  const parentId = rawParentId ?? null;

  const { data: ancestors } = useAncestors(parentId);
  const activeTask = ancestors && ancestors.length > 0 ? ancestors[ancestors.length - 1] : null;

  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 border-b bg-background px-6 py-3">
        <Breadcrumb ancestors={ancestors ?? []} />
      </div>
      {activeTask && (
        <div className="shrink-0 border-b bg-background px-6 py-3">
          <ActiveScopeCard task={activeTask} />
        </div>
      )}
      <div className="min-h-0 flex-1">
        <KanbanBoardPage parentId={parentId} />
      </div>
    </div>
  );
}
