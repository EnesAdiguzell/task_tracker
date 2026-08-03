import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow, ReactFlowProvider, Background, Controls, MiniMap,
  useNodesState, useEdgesState, useReactFlow, useNodesInitialized,
  type Node, type NodeTypes,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useNavigate } from 'react-router-dom';
import { TaskNode } from './components/TaskNode.tsx';
import { LayoutToolbar } from './components/LayoutToolbar.tsx';
import { buildGraph, type TaskNodeData } from './graph-builder.ts';
import { layoutGraph } from './layout.ts';
import { useTaskTree } from '@/features/tasks/hooks/useTaskTree.ts';
import { useArchiveTask } from '@/features/tasks/hooks/useArchiveTask.ts';
import { useTaskDialog } from '@/features/tasks/components/TaskDialogProvider.tsx';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog.tsx';
import type { Task } from '@/shared/types/task.ts';
import { cn } from '@/shared/lib/cn.ts';

const nodeTypes: NodeTypes = { task: TaskNode };

export function NodeMap(): JSX.Element {
  return (
    <ReactFlowProvider>
      <NodeMapInner />
    </ReactFlowProvider>
  );
}

function InitialFitView(): null {
  const { fitView } = useReactFlow();
  const nodesInitialized = useNodesInitialized();
  const hasFittedRef = useRef(false);
  useEffect(() => {
    if (hasFittedRef.current) return;
    if (!nodesInitialized) return;
    const timer = setTimeout(() => {
      fitView({ padding: 0.15, maxZoom: 1.2, duration: 300 });
      hasFittedRef.current = true;
    }, 100);
    return () => clearTimeout(timer);
  }, [nodesInitialized, fitView]);
  return null;
}

interface Point { x: number; y: number; }

function NodeMapInner(): JSX.Element {
  const { data: tasks = [], isLoading, error } = useTaskTree();
  const { fitView } = useReactFlow();
  const navigate = useNavigate();
  const { openCreate } = useTaskDialog();
  const archiveTask = useArchiveTask();

  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [pendingArchive, setPendingArchive] = useState<Task | null>(null);

  // Kullanıcının root'ları taşıdığı offsetler. Sayfa yenilenene kadar kalıcı.
  const [rootOffsets, setRootOffsets] = useState<Map<string, Point>>(new Map());
  // Drag sırasında root'un son pozisyonunu tut — delta hesaplamak için.
  const lastRootPosRef = useRef<Point | null>(null);

  const tasksById = useMemo(() => {
    const map = new Map<string, Task>();
    for (const t of tasks) map.set(t.id, t);
    return map;
  }, [tasks]);

  // Her task için root id'sini bulan lookup.
  const rootIdByTaskId = useMemo(() => {
    const map = new Map<string, string>();
    const findRoot = (taskId: string): string => {
      if (map.has(taskId)) return map.get(taskId)!;
      const t = tasksById.get(taskId);
      if (!t) return taskId;
      const rootId = t.parentId === null ? t.id : findRoot(t.parentId);
      map.set(taskId, rootId);
      return rootId;
    };
    for (const t of tasks) findRoot(t.id);
    return map;
  }, [tasks, tasksById]);

  // Root'ların descendant'larını çıkarmak için parent → children map.
  const childrenByParentId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const t of tasks) {
      if (t.parentId === null) continue;
      const arr = map.get(t.parentId) ?? [];
      arr.push(t.id);
      map.set(t.parentId, arr);
    }
    return map;
  }, [tasks]);

  const getSubtreeIds = useCallback((rootId: string): Set<string> => {
    const result = new Set<string>([rootId]);
    const stack = [rootId];
    while (stack.length > 0) {
      const cur = stack.pop()!;
      const kids = childrenByParentId.get(cur) ?? [];
      for (const k of kids) {
        if (result.has(k)) continue;
        result.add(k);
        stack.push(k);
      }
    }
    return result;
  }, [childrenByParentId]);

  const didInitialExpandRef = useRef(false);
  useEffect(() => {
    if (didInitialExpandRef.current) return;
    if (tasks.length === 0) return;
    const rootExpands = new Set<string>();
    for (const t of tasks) {
      if (t.parentId === null && (t.childrenCount ?? 0) > 0) rootExpands.add(t.id);
    }
    if (rootExpands.size > 0) {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        for (const id of rootExpands) next.add(id);
        return next;
      });
    }
    didInitialExpandRef.current = true;
  }, [tasks]);

  const handleToggleExpand = useCallback((taskId: string): void => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  }, []);

  useEffect(() => {
    const handler = (e: Event): void => {
      const detail = (e as CustomEvent<{ taskId: string }>).detail;
      if (detail?.taskId) handleToggleExpand(detail.taskId);
    };
    document.addEventListener('node-toggle-expand', handler);
    return () => document.removeEventListener('node-toggle-expand', handler);
  }, [handleToggleExpand]);

  useEffect(() => {
    const handler = (e: Event): void => {
      const detail = (e as CustomEvent<{ taskId: string; action: string }>).detail;
      if (!detail) return;
      const task = tasksById.get(detail.taskId);
      if (!task) return;
      switch (detail.action) {
        case 'add-child':
          setExpandedIds((prev) => new Set(prev).add(detail.taskId));
          openCreate({ parentId: detail.taskId });
          break;
        case 'open-in-kanban':
          navigate(`/kanban/${detail.taskId}`);
          break;
        case 'archive':
          setPendingArchive(task);
          break;
      }
    };
    document.addEventListener('node-action', handler);
    return () => document.removeEventListener('node-action', handler);
  }, [tasksById, openCreate, navigate]);

  // Dagre layout — ham pozisyonlar.
  const { nodes: rawNodes, edges: layoutedEdges } = useMemo(() => {
    const { nodes, edges } = buildGraph({ tasks, expandedIds, draggingId });
    return layoutGraph(nodes, edges, { rankSep: 100, nodeSep: 60 });
  }, [tasks, expandedIds, draggingId]);

  // rootOffsets'i uygula: her node için root'unun offset'ini pozisyonuna ekle.
  const layoutedNodes = useMemo(() => {
    if (rootOffsets.size === 0) return rawNodes;
    return rawNodes.map((node) => {
      const rootId = rootIdByTaskId.get(node.id);
      if (!rootId) return node;
      const offset = rootOffsets.get(rootId);
      if (!offset) return node;
      return {
        ...node,
        position: { x: node.position.x + offset.x, y: node.position.y + offset.y },
      };
    });
  }, [rawNodes, rootOffsets, rootIdByTaskId]);

  const [nodes, setNodes, onNodesChange] = useNodesState<TaskNodeData>(layoutedNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(layoutedEdges);

  useEffect(() => { setNodes(layoutedNodes); }, [layoutedNodes, setNodes]);
  useEffect(() => { setEdges(layoutedEdges); }, [layoutedEdges, setEdges]);

  const handleNodeDragStart = useCallback((_: React.MouseEvent, node: Node): void => {
    const task = tasksById.get(node.id);
    if (!task || task.parentId !== null) return; // sadece root
    setDraggingId(node.id);
    lastRootPosRef.current = { x: node.position.x, y: node.position.y };
  }, [tasksById]);

  const handleNodeDrag = useCallback((_: React.MouseEvent, node: Node): void => {
    const task = tasksById.get(node.id);
    if (!task || task.parentId !== null) return;
    const last = lastRootPosRef.current;
    if (!last) return;
    const dx = node.position.x - last.x;
    const dy = node.position.y - last.y;
    if (dx === 0 && dy === 0) return;
    lastRootPosRef.current = { x: node.position.x, y: node.position.y };

    const subtreeIds = getSubtreeIds(node.id);
    // Subtree'nin tüm node'larını (root hariç — react flow zaten güncelledi)
    // aynı delta ile kaydır.
    setNodes((nds) =>
      nds.map((n) => {
        if (n.id === node.id) return n;
        if (!subtreeIds.has(n.id)) return n;
        return { ...n, position: { x: n.position.x + dx, y: n.position.y + dy } };
      }),
    );
  }, [tasksById, getSubtreeIds, setNodes]);

  const handleNodeDragStop = useCallback((_: React.MouseEvent, node: Node): void => {
    const task = tasksById.get(node.id);
    if (!task || task.parentId !== null) {
      setDraggingId(null);
      lastRootPosRef.current = null;
      return;
    }
    // Bu root'un mevcut rawNodes'taki dagre-original pozisyonunu bul.
    const original = rawNodes.find((n) => n.id === node.id);
    if (!original) {
      setDraggingId(null);
      lastRootPosRef.current = null;
      return;
    }
    const newOffset: Point = {
      x: node.position.x - original.position.x,
      y: node.position.y - original.position.y,
    };
    setRootOffsets((prev) => {
      const next = new Map(prev);
      next.set(node.id, newOffset);
      return next;
    });
    setDraggingId(null);
    lastRootPosRef.current = null;
  }, [tasksById, rawNodes]);

  const handleCollapseAll = useCallback(() => setExpandedIds(new Set()), []);
  const handleFitView = useCallback(() => { fitView({ padding: 0.15, maxZoom: 1.2, duration: 400 }); }, [fitView]);
  const handleCreateRoot = useCallback(() => { openCreate({ parentId: null }); }, [openCreate]);
  const handleResetLayout = useCallback(() => {
    setRootOffsets(new Map());
    setTimeout(() => fitView({ padding: 0.15, maxZoom: 1.2, duration: 400 }), 50);
  }, [fitView]);

  if (isLoading && tasks.length === 0) {
    return <div className="flex h-full items-center justify-center text-muted-foreground">Yükleniyor…</div>;
  }
  if (error !== null) {
    return <div className="p-6 text-destructive">Node Map yüklenemedi: {error.message}</div>;
  }
  const rootsExist = tasks.some((t) => t.parentId === null);
  if (!rootsExist) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="text-5xl">🗺</div>
        <div><p className="text-lg font-semibold">Ağaç henüz boş</p><p className="mt-1 text-sm text-muted-foreground">İlk kök görevi oluşturarak başla.</p></div>
        <button type="button" onClick={handleCreateRoot} className={cn('rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground', 'hover:opacity-90 transition')}>+ İlk Kök Görevi Oluştur</button>
      </div>
    );
  }

  return (
    <>
      <div className="relative h-full w-full">
        <LayoutToolbar
          onFitView={handleFitView}
          onCollapseAll={handleCollapseAll}
          onCreateRoot={handleCreateRoot}
          onResetLayout={rootOffsets.size > 0 ? handleResetLayout : undefined}
        />
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          nodesConnectable={false}
          onNodeDragStart={handleNodeDragStart}
          onNodeDrag={handleNodeDrag}
          onNodeDragStop={handleNodeDragStop}
          minZoom={0.2}
          maxZoom={2}
          className="bg-muted/5"
        >
          <InitialFitView />
          <Background gap={20} size={1} />
          <Controls showInteractive={false} className="!bg-background !border !border-border !shadow-sm" />
          <MiniMap
            nodeColor={(node) => {
              const data = node.data as TaskNodeData;
              if (data?.task?.status === 'DONE') return '#10b981';
              if (data?.task?.status === 'IN_PROGRESS') return '#3b82f6';
              return '#94a3b8';
            }}
            pannable zoomable
            className="!bg-background !border !border-border"
          />
        </ReactFlow>
      </div>
      <ConfirmDialog
        open={pendingArchive !== null}
        title="Görevi arşivle"
        message={pendingArchive ? `"${pendingArchive.title}" ve altındaki tüm görevler arşivlenecek. Bu işlem geri alınamaz.` : ''}
        confirmLabel="Arşivle"
        variant="destructive"
        busy={archiveTask.isPending}
        onCancel={() => setPendingArchive(null)}
        onConfirm={async () => {
          if (!pendingArchive) return;
          try {
            // Root arşivlenirse offset'i temizle
            if (pendingArchive.parentId === null) {
              setRootOffsets((prev) => {
                const next = new Map(prev);
                next.delete(pendingArchive.id);
                return next;
              });
            }
            await archiveTask.mutateAsync({ id: pendingArchive.id, expectedVersion: pendingArchive.version });
            setPendingArchive(null);
          } catch { setPendingArchive(null); }
        }}
      />
    </>
  );
}
