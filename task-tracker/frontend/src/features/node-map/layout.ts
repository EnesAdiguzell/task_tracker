import dagre from 'dagre';
import type { Edge, Node } from '@xyflow/react';

const NODE_WIDTH = 240;
const NODE_HEIGHT = 130;

interface LayoutOptions {
  rankSep?: number;
  nodeSep?: number;
}

/**
 * TB (top-to-bottom) hierarchical layout — klasik ağaç yapısı.
 * Parent üstte, dallar aşağıda. Handle pozisyonları hardcoded.
 */
export function layoutGraph(
  nodes: Node[],
  edges: Edge[],
  options: LayoutOptions = {},
): { nodes: Node[]; edges: Edge[] } {
  const { rankSep = 100, nodeSep = 60 } = options;

  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: 'TB',
    ranksep: rankSep,
    nodesep: nodeSep,
    ranker: 'tight-tree',
    align: 'DL',
  });

  for (const node of nodes) {
    g.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }
  for (const edge of edges) {
    g.setEdge(edge.source, edge.target);
  }

  dagre.layout(g);

  const layoutedNodes = nodes.map((node) => {
    const pos = g.node(node.id);
    return {
      ...node,
      position: { x: pos.x - NODE_WIDTH / 2, y: pos.y - NODE_HEIGHT / 2 },
      targetPosition: 'top' as const,
      sourcePosition: 'bottom' as const,
    };
  });

  return { nodes: layoutedNodes, edges };
}

export { NODE_WIDTH, NODE_HEIGHT };
