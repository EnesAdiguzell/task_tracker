import { useRef, useState, useEffect } from 'react';
import { cn } from '@/shared/lib/cn.ts';
import { DEFAULT_DIRECTIONS, SORT_KEY_LABELS, type SortCriterion, type SortKey } from '../sorting.ts';

interface ColumnSortMenuProps {
  onApply: (criteria: SortCriterion[]) => void;
  disabled?: boolean;
}

const AVAILABLE_KEYS: SortKey[] = ['priority', 'dueDate', 'title', 'createdAt'];

export function ColumnSortMenu({ onApply, disabled = false }: ColumnSortMenuProps): JSX.Element {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<SortCriterion[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent): void => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const toggleKey = (key: SortKey): void => {
    setSelected((prev) => {
      const existing = prev.findIndex((c) => c.key === key);
      if (existing !== -1) return prev.filter((_, i) => i !== existing);
      return [...prev, { key, direction: DEFAULT_DIRECTIONS[key] }];
    });
  };

  const toggleDirection = (key: SortKey): void => {
    setSelected((prev) => prev.map((c) => c.key === key ? { ...c, direction: c.direction === 'asc' ? 'desc' : 'asc' } : c));
  };

  const apply = (): void => {
    if (selected.length === 0) return;
    onApply(selected);
    setOpen(false);
    setSelected([]);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button" disabled={disabled} onClick={() => setOpen((v) => !v)}
        className={cn('rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground', disabled && 'cursor-not-allowed opacity-50')}
      >
        Sırala ▾
      </button>

      {open && (
        <div className="absolute right-0 top-full z-30 mt-1 w-56 rounded-md border bg-background p-2 shadow-lg">
          <div className="mb-2 px-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Sıralama ölçütü</div>
          <ul className="space-y-0.5">
            {AVAILABLE_KEYS.map((key) => {
              const idx = selected.findIndex((c) => c.key === key);
              const criterion = idx !== -1 ? selected[idx] : null;
              return (
                <li key={key}>
                  <label className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-muted">
                    <input type="checkbox" checked={idx !== -1} onChange={() => toggleKey(key)} className="h-3.5 w-3.5" />
                    <span className="flex-1">{SORT_KEY_LABELS[key]}</span>
                    {criterion && (
                      <>
                        <span className="text-[10px] text-muted-foreground">{idx + 1}.</span>
                        <button type="button" onClick={(e) => { e.preventDefault(); toggleDirection(key); }} className="rounded border px-1 text-[10px] hover:bg-background">
                          {criterion.direction === 'asc' ? '↑' : '↓'}
                        </button>
                      </>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
          <div className="mt-2 flex justify-end gap-1 border-t pt-2">
            <button type="button" onClick={() => { setSelected([]); setOpen(false); }} className="rounded-md px-2 py-1 text-xs hover:bg-muted">İptal</button>
            <button type="button" onClick={apply} disabled={selected.length === 0} className={cn('rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60')}>Uygula</button>
          </div>
        </div>
      )}
    </div>
  );
}
