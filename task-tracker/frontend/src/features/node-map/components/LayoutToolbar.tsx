import { cn } from '@/shared/lib/cn.ts';

interface LayoutToolbarProps {
  onFitView: () => void;
  onCollapseAll: () => void;
  onCreateRoot: () => void;
  onResetLayout?: () => void;
}

export function LayoutToolbar({
  onFitView, onCollapseAll, onCreateRoot, onResetLayout,
}: LayoutToolbarProps): JSX.Element {
  return (
    <div className="absolute left-4 top-4 z-10 flex items-center gap-1 rounded-md border bg-background/95 p-1 shadow-sm backdrop-blur-sm">
      <ToolbarButton onClick={onFitView} label="Ekrana sığdır">⛶</ToolbarButton>
      <ToolbarButton onClick={onCollapseAll} label="Hepsini kapat">⇤</ToolbarButton>
      {onResetLayout && (
        <ToolbarButton onClick={onResetLayout} label="Otomatik yerleşime döndür">↺</ToolbarButton>
      )}
      <div className="mx-1 h-4 w-px bg-border" />
      <button
        type="button"
        onClick={onCreateRoot}
        title="Yeni kök görev"
        className={cn(
          'flex h-7 items-center gap-1 rounded px-2 text-xs font-medium transition',
          'bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground',
        )}
      >
        + Kök
      </button>
    </div>
  );
}

function ToolbarButton({ children, onClick, label }: {
  children: React.ReactNode; onClick: () => void; label: string;
}): JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={cn(
        'flex h-7 w-7 items-center justify-center rounded text-sm transition',
        'text-muted-foreground hover:bg-muted hover:text-foreground',
      )}
    >
      {children}
    </button>
  );
}
