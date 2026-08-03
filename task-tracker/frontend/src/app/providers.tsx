import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { BrowserRouter } from 'react-router-dom';
import { queryClient } from '@/shared/api/queryClient.ts';
import { AuthProvider } from '@/features/auth/AuthContext.tsx';
import { TaskDialogProvider } from '@/features/tasks/components/TaskDialogProvider.tsx';
import { KanbanSearchProvider } from '@/features/kanban/KanbanSearchContext.tsx';
import type { ReactNode } from 'react';

export function AppProviders({ children }: { children: ReactNode }): JSX.Element {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <KanbanSearchProvider>
            <TaskDialogProvider>{children}</TaskDialogProvider>
          </KanbanSearchProvider>
        </AuthProvider>
      </BrowserRouter>
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}
