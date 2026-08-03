import { useEffect, useState, type FormEvent } from 'react';
import { useTask as useTaskSingle } from '../hooks/useTask.ts';
import { useUpdateTask } from '../hooks/useUpdateTask.ts';
import { useCreateTask } from '../hooks/useCreateTask.ts';
import { useArchiveTask } from '../hooks/useArchiveTask.ts';
import { useAssignees } from '../hooks/useAssignees.ts';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog.tsx';
import { ApiError } from '@/shared/api/errors.ts';
import { cn } from '@/shared/lib/cn.ts';
import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS, type Task, type TaskPriority, type TaskStatus } from '@/shared/types/task.ts';
import { useTaskDialog, type DialogState, type CreateDialogInitial } from './TaskDialogProvider.tsx';

interface TaskDialogProps { state: DialogState; onClose: () => void; }

export function TaskDialog({ state, onClose }: TaskDialogProps): JSX.Element | null {
  if (state.mode === 'closed') return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div role="dialog" className="w-full max-w-lg rounded-lg border bg-background shadow-lg" onClick={(e) => e.stopPropagation()}>
        {state.mode === 'edit' ? <EditMode taskId={state.taskId} onClose={onClose} /> : <CreateMode initial={state.initial} onClose={onClose} />}
      </div>
    </div>
  );
}

function EditMode({ taskId, onClose }: { taskId: string; onClose: () => void }): JSX.Element {
  const { data: task, isLoading, error } = useTaskSingle(taskId);
  const updateMutation = useUpdateTask();
  const archiveMutation = useArchiveTask();
  const { data: assignees } = useAssignees();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  if (isLoading) return <div className="p-8 text-center text-sm text-muted-foreground">Yükleniyor…</div>;
  if (error !== null || task === undefined) return (
    <div className="p-6">
      <h2 className="mb-2 text-base font-semibold text-destructive">Görev yüklenemedi</h2>
      <p className="text-sm text-muted-foreground">{error instanceof Error ? error.message : 'Bilinmeyen hata'}</p>
      <div className="mt-4 flex justify-end">
        <button type="button" onClick={onClose} className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted">Kapat</button>
      </div>
    </div>
  );

  return (
    <>
      {task.parentId !== null && <ParentLink parentId={task.parentId} />}
      <TaskFormBody mode="edit" task={task} assignees={assignees} onClose={onClose} onArchiveRequest={() => setConfirmDeleteOpen(true)} updateMutation={updateMutation} />
      <ConfirmDialog
        open={confirmDeleteOpen} title="Görevi arşivle" message={`"${task.title}" ve alt görevleri arşivlenecek. Bu işlem geri alınamaz.`}
        confirmLabel="Arşivle" variant="destructive" busy={archiveMutation.isPending}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          try { await archiveMutation.mutateAsync({ id: task.id, expectedVersion: task.version }); setConfirmDeleteOpen(false); onClose(); } catch { setConfirmDeleteOpen(false); }
        }}
      />
    </>
  );
}

function ParentLink({ parentId }: { parentId: string }): JSX.Element {
  const { data: parent } = useTaskSingle(parentId);
  const { openEdit } = useTaskDialog();

  if (!parent) return <div className="border-b bg-muted/30 px-4 py-2 text-xs text-muted-foreground">↳ Üst görev yükleniyor…</div>;
  return (
    <button type="button" onClick={() => openEdit(parent.id)} className={cn('flex w-full items-center gap-1 border-b bg-muted/30 px-4 py-2 text-xs', 'text-muted-foreground hover:bg-muted hover:text-foreground transition')}>
      <span aria-hidden>↳</span><span className="text-muted-foreground">Üst görev:</span><span className="font-medium text-foreground truncate">{parent.title}</span>
    </button>
  );
}

function CreateMode({ initial, onClose }: { initial: CreateDialogInitial; onClose: () => void }): JSX.Element {
  const createMutation = useCreateTask();
  const { data: assignees } = useAssignees();
  return <TaskFormBody mode="create" initial={initial} assignees={assignees} onClose={onClose} createMutation={createMutation} />;
}

interface FormState { title: string; description: string; status: TaskStatus; priority: TaskPriority; assigneeId: string | null; dueDate: string; }
const DEFAULT_FORM: FormState = { title: '', description: '', status: 'TODO', priority: 'MEDIUM', assigneeId: null, dueDate: '' };

function taskToFormState(task: Task): FormState {
  return { title: task.title, description: task.description ?? '', status: task.status, priority: task.priority, assigneeId: task.assigneeId, dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '' };
}
function initialToFormState(initial: CreateDialogInitial): FormState {
  return { ...DEFAULT_FORM, ...(initial.status !== undefined ? { status: initial.status } : {}), ...(initial.priority !== undefined ? { priority: initial.priority } : {}) };
}

type TaskFormBodyProps =
  | { mode: 'edit'; task: Task; assignees: ReturnType<typeof useAssignees>['data']; onClose: () => void; onArchiveRequest: () => void; updateMutation: ReturnType<typeof useUpdateTask>; }
  | { mode: 'create'; initial: CreateDialogInitial; assignees: ReturnType<typeof useAssignees>['data']; onClose: () => void; createMutation: ReturnType<typeof useCreateTask>; };

function TaskFormBody(props: TaskFormBodyProps): JSX.Element {
  const [form, setForm] = useState<FormState>(() => props.mode === 'edit' ? taskToFormState(props.task) : initialToFormState(props.initial));
  const [error, setError] = useState<string | null>(null);
  const [conflictNotice, setConflictNotice] = useState(false);

  useEffect(() => {
    if (props.mode !== 'edit') return;
    const remote = taskToFormState(props.task);
    setForm((current) => (isFormEqual(current, remote) ? current : current));
  }, [props.mode === 'edit' ? props.task.updatedAt : null, props.mode === 'edit' ? props.task.version : null]);

  const isPending = props.mode === 'edit' ? props.updateMutation.isPending : props.createMutation.isPending;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault(); setError(null);
    try {
      if (props.mode === 'edit') { await submitEdit(props, form); onSuccess(); }
      else { await submitCreate(props, form); onSuccess(); }
    } catch (err) {
      if (err instanceof ApiError && err.isVersionConflict) setConflictNotice(true);
      else setError(err instanceof ApiError ? err.message : 'İşlem sırasında hata oluştu');
    }
  };

  const onSuccess = (): void => { setConflictNotice(false); props.onClose(); };
  const canSubmit = form.title.trim().length > 0 && !isPending;

  return (
    <form onSubmit={handleSubmit} className="flex max-h-[85vh] flex-col">
      <DialogHeader mode={props.mode} task={props.mode === 'edit' ? props.task : null} onClose={props.onClose} />
      <div className="flex-1 overflow-y-auto p-4">
        {conflictNotice && <div className="mb-4 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-800">Bu görev başka bir kullanıcı tarafından güncellenmiş. Değişikliklerini inceleyip tekrar Kaydet'e basın.</div>}
        <FormFields form={form} setForm={setForm} assignees={props.assignees} />
        {props.mode === 'edit' && <ReadOnlyMeta task={props.task} />}
        {error !== null && <div className="mt-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</div>}
      </div>
      <div className="flex items-center justify-between border-t p-4">
        {props.mode === 'edit' ? <button type="button" onClick={props.onArchiveRequest} className="rounded-md border border-destructive/40 px-3 py-1.5 text-sm text-destructive hover:bg-destructive/10">Arşivle</button> : <div />}
        <div className="flex gap-2">
          <button type="button" onClick={props.onClose} className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted">Vazgeç</button>
          <button type="submit" disabled={!canSubmit} className={cn('rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60')}>
            {isPending ? (props.mode === 'edit' ? 'Kaydediliyor…' : 'Oluşturuluyor…') : (props.mode === 'edit' ? 'Kaydet' : 'Oluştur')}
          </button>
        </div>
      </div>
    </form>
  );
}

async function submitEdit(props: Extract<TaskFormBodyProps, { mode: 'edit' }>, form: FormState): Promise<void> {
  const patch: Record<string, unknown> = {};
  const trimmedTitle = form.title.trim(); if (trimmedTitle !== props.task.title) patch.title = trimmedTitle;
  const nextDescription = form.description.trim() === '' ? null : form.description.trim(); if (nextDescription !== props.task.description) patch.description = nextDescription;
  if (form.status !== props.task.status) patch.status = form.status; if (form.priority !== props.task.priority) patch.priority = form.priority; if (form.assigneeId !== props.task.assigneeId) patch.assigneeId = form.assigneeId;
  const nextDueDate = form.dueDate === '' ? null : new Date(`${form.dueDate}T00:00:00Z`).toISOString(); if (nextDueDate !== props.task.dueDate) patch.dueDate = nextDueDate;
  if (Object.keys(patch).length === 0) return;
  await props.updateMutation.mutateAsync({ id: props.task.id, expectedVersion: props.task.version, patch: patch as any });
}

async function submitCreate(props: Extract<TaskFormBodyProps, { mode: 'create' }>, form: FormState): Promise<void> {
  await props.createMutation.mutateAsync({
    title: form.title.trim(), description: form.description.trim() === '' ? null : form.description.trim(), status: form.status,
    priority: form.priority, assigneeId: form.assigneeId, dueDate: form.dueDate === '' ? null : new Date(`${form.dueDate}T00:00:00Z`).toISOString(),
    parentId: props.initial.parentId ?? null,
  });
}

function DialogHeader({ mode, task, onClose }: { mode: 'edit' | 'create'; task: Task | null; onClose: () => void; }): JSX.Element {
  return (
    <div className="flex items-start justify-between border-b p-4">
      <div>
        <h2 className="text-base font-semibold">{mode === 'edit' ? 'Görev Detayı' : 'Yeni Görev'}</h2>
        {mode === 'edit' && task !== null && <p className="mt-0.5 text-xs text-muted-foreground">v{task.version} · Son güncelleme {new Date(task.updatedAt).toLocaleString('tr-TR')}</p>}
      </div>
      <button type="button" onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted">✕</button>
    </div>
  );
}

function FormFields({ form, setForm, assignees }: { form: FormState; setForm: any; assignees: ReturnType<typeof useAssignees>['data']; }): JSX.Element {
  return (
    <div className="space-y-4">
      <FormField label="Başlık" htmlFor="td-title"><input id="td-title" type="text" required maxLength={200} autoFocus value={form.title} onChange={(e) => setForm((s: any) => ({ ...s, title: e.target.value }))} className={inputClass} /></FormField>
      <FormField label="Açıklama" htmlFor="td-description"><textarea id="td-description" rows={4} maxLength={5000} value={form.description} onChange={(e) => setForm((s: any) => ({ ...s, description: e.target.value }))} className={cn(inputClass, 'resize-none')} /></FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Durum" htmlFor="td-status"><select id="td-status" value={form.status} onChange={(e) => setForm((s: any) => ({ ...s, status: e.target.value }))} className={inputClass}>{(Object.keys(TASK_STATUS_LABELS) as TaskStatus[]).map((s) => <option key={s} value={s}>{TASK_STATUS_LABELS[s]}</option>)}</select></FormField>
        <FormField label="Öncelik" htmlFor="td-priority"><select id="td-priority" value={form.priority} onChange={(e) => setForm((s: any) => ({ ...s, priority: e.target.value }))} className={inputClass}>{(Object.keys(TASK_PRIORITY_LABELS) as TaskPriority[]).map((p) => <option key={p} value={p}>{TASK_PRIORITY_LABELS[p]}</option>)}</select></FormField>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Bitiş tarihi" htmlFor="td-due"><input id="td-due" type="date" value={form.dueDate} onChange={(e) => setForm((s: any) => ({ ...s, dueDate: e.target.value }))} className={inputClass} /></FormField>
        <FormField label="Atanan" htmlFor="td-assignee"><select id="td-assignee" value={form.assigneeId ?? ''} onChange={(e) => setForm((s: any) => ({ ...s, assigneeId: e.target.value === '' ? null : e.target.value }))} className={inputClass}>{assignees.map((a) => <option key={a.id ?? 'unassigned'} value={a.id ?? ''}>{a.label}</option>)}</select></FormField>
      </div>
    </div>
  );
}

function ReadOnlyMeta({ task }: { task: Task }): JSX.Element {
  return (
    <div className="mt-4 rounded-md border border-dashed p-3 text-xs text-muted-foreground">
      <div className="grid grid-cols-2 gap-2">
        <div><span className="font-medium">Verilme tarihi: </span>{new Date(task.createdAt).toLocaleString('tr-TR')}</div>
        <div><span className="font-medium">Son güncelleme: </span>{new Date(task.updatedAt).toLocaleString('tr-TR')}</div>
      </div>
    </div>
  );
}

const inputClass = cn('w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary');
function FormField({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) { return <div><label htmlFor={htmlFor} className="mb-1 block text-sm font-medium">{label}</label>{children}</div>; }
function isFormEqual(a: FormState, b: FormState): boolean { return a.title === b.title && a.description === b.description && a.status === b.status && a.priority === b.priority && a.assigneeId === b.assigneeId && a.dueDate === b.dueDate; }
