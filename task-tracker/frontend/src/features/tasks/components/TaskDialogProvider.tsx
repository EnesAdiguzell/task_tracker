import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { TaskDialog } from './TaskDialog.tsx';
import type { TaskPriority, TaskStatus } from '@/shared/types/task.ts';

export interface CreateDialogInitial {
  status?: TaskStatus;
  priority?: TaskPriority;
  parentId?: string | null;
}

export type DialogState =
  | { mode: 'closed' }
  | { mode: 'edit'; taskId: string }
  | { mode: 'create'; initial: CreateDialogInitial };

interface TaskDialogContextValue {
  openEdit: (taskId: string) => void;
  openCreate: (initial?: CreateDialogInitial) => void;
  close: () => void;
}

const TaskDialogContext = createContext<TaskDialogContextValue | null>(null);

export function TaskDialogProvider({ children }: { children: ReactNode }): JSX.Element {
  const [state, setState] = useState<DialogState>({ mode: 'closed' });

  const openEdit = useCallback((taskId: string) => setState({ mode: 'edit', taskId }), []);
  const openCreate = useCallback((initial: CreateDialogInitial = {}) => setState({ mode: 'create', initial }), []);
  const close = useCallback(() => setState({ mode: 'closed' }), []);

  const value = useMemo<TaskDialogContextValue>(() => ({ openEdit, openCreate, close }), [openEdit, openCreate, close]);

  return (
    <TaskDialogContext.Provider value={value}>
      {children}
      <TaskDialog state={state} onClose={close} />
    </TaskDialogContext.Provider>
  );
}

export function useTaskDialog(): TaskDialogContextValue {
  const ctx = useContext(TaskDialogContext);
  if (!ctx) throw new Error('useTaskDialog must be used within <TaskDialogProvider>');
  return ctx;
}
