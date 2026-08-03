import { useKanbanSearch } from '../KanbanSearchContext.tsx';
import { cn } from '@/shared/lib/cn.ts';

export function KanbanSearchInput(): JSX.Element {
  const { query, setQuery, clear } = useKanbanSearch();
  return (
    <div className="relative w-full max-w-md">
      <input type="search" placeholder="Başlık, açıklama veya atanan kişide ara…" value={query} onChange={(e) => setQuery(e.target.value)} className={cn('w-full rounded-md border bg-muted/40 px-3 py-1.5 pl-8 text-sm', 'focus:outline-none focus:ring-2 focus:ring-primary focus:bg-background')} />
      <span aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">🔍</span>
      {query.length > 0 && <button type="button" onClick={clear} aria-label="Aramayı temizle" className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground">✕</button>}
    </div>
  );
}
