import { httpClient } from './httpClient.ts';
import { queryClient, queryKeys } from './queryClient.ts';
import type { SseTicketResponse } from '../types/api.ts';

/**
 * SSE payload — backend `events.types.ts` ile senkron.
 */
export interface TaskEventPayload {
  op: 'INSERT' | 'UPDATE' | 'DELETE';
  taskId: string;
  path: string;
  status: string;
  assignee: string | null;
  version: number;
  at: number;
}

interface SseConnection {
  close(): void;
}

const INITIAL_BACKOFF_MS = 1_000;
const MAX_BACKOFF_MS = 30_000;

/**
 * SSE bağlantısı kurar ve otomatik reconnect yönetir.
 *
 * Native EventSource default olarak same-URL reconnect dener; ama bizim
 * ticket'ımız 30 saniyede expire olur. Bu yüzden error'da EventSource'u
 * close edip yeni ticket alıp yeni EventSource açıyoruz.
 *
 * Reconnect'te tüm task query'lerini invalidate ediyoruz: kesinti sırasında
 * kaçırdığımız olayları böyle telafi ediyoruz.
 */
export function connectSseStream(): SseConnection {
  let currentSource: EventSource | null = null;
  let backoffMs = INITIAL_BACKOFF_MS;
  let reconnectTimer: number | null = null;
  let stopped = false;

  async function connect(): Promise<void> {
    if (stopped) return;
    try {
      const { ticket } = await httpClient.post<SseTicketResponse>(
        '/events/ticket',
        undefined,
      );

      // Ticket URL'de görünür — SSE için standart pratik, ticket 30sn ömürlü + read-only.
      const source = new EventSource(
        `/api/v1/events?ticket=${encodeURIComponent(ticket)}`,
      );
      currentSource = source;

      source.addEventListener('task', (e) => {
        try {
          const payload = JSON.parse((e as MessageEvent).data) as TaskEventPayload;
          handleTaskEvent(payload);
        } catch {
          /* malformed payload — yoksay */
        }
      });

      source.addEventListener('close', () => {
        source.close();
        if (currentSource === source) currentSource = null;
        scheduleReconnect();
      });

      source.onopen = () => {
        // Başarılı bağlantıda backoff resetle.
        backoffMs = INITIAL_BACKOFF_MS;
      };

      source.onerror = () => {
        source.close();
        if (currentSource === source) currentSource = null;
        scheduleReconnect();
      };
    } catch {
      // Ticket alınamadı (auth kaybı vs) — reconnect denemeye devam.
      scheduleReconnect();
    }
  }

  function scheduleReconnect(): void {
    if (stopped || reconnectTimer !== null) return;
    const delay = backoffMs;
    backoffMs = Math.min(backoffMs * 2, MAX_BACKOFF_MS);

    // Kesinti sırasında bir şey kaçırdığımızı kabul edip refetch tetikliyoruz.
    void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all() });

    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      void connect();
    }, delay);
  }

  void connect();

  return {
    close(): void {
      stopped = true;
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      currentSource?.close();
      currentSource = null;
    },
  };
}

/**
 * Task event'ini hedefli invalidation'a çevirir. Kör invalidateAll yerine
 * yalnızca etkilenen key'leri güncelliyoruz — gereksiz refetch yok.
 * Drill-down için parentId taşıyan kanban key'leri predicate ile yakalanıyor.
 */
function handleTaskEvent(payload: TaskEventPayload): void {
  // Kanban her scope için invalidate — hangi scope'ta olduğumuzu bilmiyoruz,
  // React Query yalnız aktif olanı gerçekten refetch ediyor.
  void queryClient.invalidateQueries({
    predicate: (query) =>
      Array.isArray(query.queryKey) &&
      query.queryKey[0] === 'tasks' &&
      query.queryKey[1] === 'kanban',
  });

  void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.detail(payload.taskId) });

  if (!payload.path.includes('.')) {
    void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.roots() });
  }

  void queryClient.invalidateQueries({
    predicate: (query) =>
      Array.isArray(query.queryKey) &&
      query.queryKey[0] === 'tasks' &&
      (query.queryKey[1] === 'subtree' ||
        query.queryKey[1] === 'children' ||
        query.queryKey[1] === 'ancestors'),
  });
}
