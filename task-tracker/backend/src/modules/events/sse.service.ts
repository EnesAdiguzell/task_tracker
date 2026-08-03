import type { Response } from 'express';
import { nanoid } from 'nanoid';
import { logger } from '../../config/logger.js';
import { eventBus } from './event-bus.js';
import type { TaskEventPayload } from './events.types.js';

interface SseClient {
  readonly id: string;
  readonly userId: string;
  readonly res: Response;
  readonly heartbeat: NodeJS.Timeout;
}

const HEARTBEAT_MS = 20_000;

export class SseService {
  private readonly clients = new Map<string, SseClient>();
  private busListener: ((payload: TaskEventPayload) => void) | null = null;

  start(): void {
    if (this.busListener) return;
    this.busListener = (payload) => this.broadcastTask(payload);
    eventBus.on('task', this.busListener);
    logger.info('sse.service.started');
  }

  async stop(): Promise<void> {
    if (this.busListener) {
      eventBus.off('task', this.busListener);
      this.busListener = null;
    }
    for (const [id, client] of this.clients) {
      try {
        clearInterval(client.heartbeat);
        if (!client.res.writableEnded) {
          client.res.write(`event: close\ndata: {"reason":"server_shutdown"}\n\n`);
          client.res.end();
        }
      } catch (err) {
        logger.warn({ err, clientId: id }, 'sse.client.stop.error');
      }
    }
    this.clients.clear();
    logger.info('sse.service.stopped');
  }

  register(userId: string, res: Response): string {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    res.write(`: connected\n\n`);

    const clientId = nanoid(12);
    const heartbeat = setInterval(() => {
      const client = this.clients.get(clientId);
      if (!client) return;
      try {
        client.res.write(`: heartbeat ${Date.now()}\n\n`);
      } catch (err) {
        logger.warn({ err, clientId }, 'sse.heartbeat.write_failed');
        this.unregister(clientId);
      }
    }, HEARTBEAT_MS);

    this.clients.set(clientId, { id: clientId, userId, res, heartbeat });
    logger.debug(
      { clientId, userId, totalClients: this.clients.size },
      'sse.client.registered',
    );

    return clientId;
  }

  unregister(clientId: string): void {
    const client = this.clients.get(clientId);
    if (!client) return;
    clearInterval(client.heartbeat);
    this.clients.delete(clientId);
    try {
      if (!client.res.writableEnded) client.res.end();
    } catch {
      // Zaten kopmuş
    }
    logger.debug(
      { clientId, totalClients: this.clients.size },
      'sse.client.unregistered',
    );
  }

  get connectedCount(): number {
    return this.clients.size;
  }

  private broadcastTask(payload: TaskEventPayload): void {
    if (this.clients.size === 0) return;
    const message = this.formatEvent('task', payload);
    for (const [id, client] of this.clients) {
      try {
        client.res.write(message);
      } catch (err) {
        logger.warn({ err, clientId: id }, 'sse.broadcast.write_failed');
        this.unregister(id);
      }
    }
  }

  private formatEvent(eventName: string, data: unknown): string {
    return `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  }
}

export const sseService = new SseService();
