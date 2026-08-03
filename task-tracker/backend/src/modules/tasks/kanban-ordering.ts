export const KANBAN_STEP = 1 << 16; // 65_536

const SAFE_MAX = 1 << 30; //  1_073_741_824
const SAFE_MIN = -(1 << 30);

export interface KanbanOrderResult {
  readonly newOrder: number;
  readonly requiresRebalance: boolean;
}

export function computeKanbanOrder(
  previousOrder: number | null,
  nextOrder: number | null,
): KanbanOrderResult {
  if (previousOrder === null && nextOrder === null) {
    return { newOrder: 0, requiresRebalance: false };
  }

  if (previousOrder === null) {
    const candidate = nextOrder! - KANBAN_STEP;
    return { newOrder: candidate, requiresRebalance: candidate <= SAFE_MIN };
  }

  if (nextOrder === null) {
    const candidate = previousOrder + KANBAN_STEP;
    return { newOrder: candidate, requiresRebalance: candidate >= SAFE_MAX };
  }

  const gap = nextOrder - previousOrder;
  if (gap < 2) {
    return { newOrder: previousOrder + KANBAN_STEP, requiresRebalance: true };
  }
  const midpoint = previousOrder + Math.floor(gap / 2);
  return { newOrder: midpoint, requiresRebalance: false };
}
