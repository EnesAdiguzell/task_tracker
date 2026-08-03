import { MarkerType, type Edge, type Node } from '@xyflow/react';
import type { Task } from '@/shared/types/task.ts';

export interface TaskNodeData extends Record<string, unknown> {
  task: Task;
  isExpanded: boolean;
  isLeaf: boolean;
  isBeingDragged: boolean;
}

interface BuildOptions {
  tasks: Task[];
  expandedIds: Set<string>;
  draggingId?: string | null;
}

const EDGE_STYLE = { strokeWidth: 2, stroke: '#94a3b8' };
const EDGE_MARKER = { type: MarkerType.ArrowClosed, width: 18, height: 18, color: '#94a3b8' };

export function buildGraph({
  tasks, expandedIds, draggingId = null,
}: BuildOptions): { nodes: Node<TaskNodeData>[]; edges: Edge[] } {
  const byId = new Map<string, Task>();
  for (const t of tasks) byId.set(t.id, t);

  const visible = new Set<string>();
  for (const t of tasks) {
    if (t.parentId === null) { visible.add(t.id); continue; }
    if (isChainExpanded(t, byId, expandedIds)) visible.add(t.id);
  }

  const nodes: Node<TaskNodeData>[] = [];
  const edges: Edge[] = [];

  for (const id of visible) {
    const task = byId.get(id);
    if (!task) continue;
    const hasChildren = (task.childrenCount ?? 0) > 0;
    const isRoot = task.parentId === null;

    nodes.push({
      id: task.id,
      type: 'task',
      position: { x: 0, y: 0 },
      // Sadece root'lar sürüklenebilir. Child'lar sabittir — onlar root ile
      // birlikte hareket eder (onNodeDrag içinde manuel).
      draggable: isRoot,
      data: {
        task,
        isExpanded: expandedIds.has(task.id),
        isLeaf: !hasChildren,
        isBeingDragged: draggingId === task.id,
      },
    });

    if (task.parentId !== null && visible.has(task.parentId)) {
      edges.push({
        id: `${task.parentId}->${task.id}`,
        source: task.parentId,
        target: task.id,
        type: 'smoothstep',
        animated: false,
        markerEnd: EDGE_MARKER,
        style: EDGE_STYLE,
        pathOptions: { borderRadius: 12, offset: 12 },
      });
    }
  }

  return { nodes, edges };
}

function isChainExpanded(task: Task, byId: Map<string, Task>, expandedIds: Set<string>): boolean {
  let cursor: Task | undefined = task;
  while (cursor && cursor.parentId !== null) {
    if (!expandedIds.has(cursor.parentId)) return false;
    cursor = byId.get(cursor.parentId);
  }
  return true;
}
