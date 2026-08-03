import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './errors.ts';

export const queryKeys = {
  auth: { me: () => ['auth', 'me'] as const },
  tasks: {
    all: () => ['tasks'] as const,
    roots: () => ['tasks', 'roots'] as const,
    tree: () => ['tasks', 'tree'] as const,
    kanban: (parentId: string | null = null) => ['tasks', 'kanban', parentId] as const,
    my: (userId: string) => ['tasks', 'my', userId] as const,
    detail: (id: string) => ['tasks', 'detail', id] as const,
    children: (parentId: string) => ['tasks', 'children', parentId] as const,
    subtree: (rootId: string) => ['tasks', 'subtree', rootId] as const,
    ancestors: (id: string) => ['tasks', 'ancestors', id] as const,
  },
} as const;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403 || error.status === 404)) return false;
        return failureCount < 3;
      },
      staleTime: 1000 * 60 * 5,
    },
  },
});
