import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

interface KanbanSearchContextValue { query: string; setQuery: (value: string) => void; clear: () => void; }
const KanbanSearchContext = createContext<KanbanSearchContextValue | null>(null);

export function KanbanSearchProvider({ children }: { children: ReactNode }): JSX.Element {
  const [query, setQueryState] = useState('');
  const setQuery = useCallback((value: string) => setQueryState(value), []);
  const clear = useCallback(() => setQueryState(''), []);
  const value = useMemo<KanbanSearchContextValue>(() => ({ query, setQuery, clear }), [query, setQuery, clear]);
  return <KanbanSearchContext.Provider value={value}>{children}</KanbanSearchContext.Provider>;
}

export function useKanbanSearch(): KanbanSearchContextValue {
  const ctx = useContext(KanbanSearchContext);
  if (!ctx) throw new Error('useKanbanSearch must be used within <KanbanSearchProvider>');
  return ctx;
}
