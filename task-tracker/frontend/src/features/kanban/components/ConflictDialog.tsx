import { cn } from '@/shared/lib/cn.ts';

interface ConflictDialogProps {
  open: boolean;
  onDismiss: () => void;
}

export function ConflictDialog({ open, onDismiss }: ConflictDialogProps): JSX.Element | null {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-lg border bg-background p-6 shadow-lg">
        <h2 className="mb-2 text-lg font-semibold">Görev güncellenmiş</h2>
        <p className="mb-4 text-sm text-muted-foreground">Bu görev başka bir kullanıcı tarafından değiştirilmiş. En güncel hâli yeniden yüklendi — lütfen tekrar deneyin.</p>
        <div className="flex justify-end">
          <button type="button" onClick={onDismiss} className={cn('rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90')}>Tamam</button>
        </div>
      </div>
    </div>
  );
}
