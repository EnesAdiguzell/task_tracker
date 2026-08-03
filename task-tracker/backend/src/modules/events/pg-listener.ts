import pg from 'pg';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { eventBus } from './event-bus.js';
import { isTaskEventPayload } from './events.types.js';

const { Client } = pg;

const CHANNEL = 'task_events';
const INITIAL_BACKOFF_MS = 1_000;
const MAX_BACKOFF_MS = 30_000;

export class PgListener {
  private client: pg.Client | null = null;
  private started = false;
  private stopping = false;
  private backoffMs = INITIAL_BACKOFF_MS;
  private reconnectTimer: NodeJS.Timeout | null = null;

  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;
    this.stopping = false;
    await this.connect();
  }

  async stop(): Promise<void> {
    this.stopping = true;
    this.started = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const client = this.client;
    this.client = null;
    if (client) {
      try {
        await client.query(`UNLISTEN ${CHANNEL}`);
        await client.end();
      } catch (err) {
        logger.warn({ err }, 'pg_listener.stop.error');
      }
    }
    logger.info('pg_listener.stopped');
  }

  private async connect(): Promise<void> {
    if (this.stopping) return;

    const client = new Client({
      connectionString: env.DATABASE_URL,
      application_name: 'task-tracker-listener',
    });

    client.on('error', (err) => {
      logger.error({ err }, 'pg_listener.client.error');
    });

    client.on('end', () => {
      if (this.stopping) return;
      logger.warn('pg_listener.client.ended, scheduling reconnect');
      if (this.client === client) this.client = null;
      this.scheduleReconnect();
    });

    client.on('notification', (msg) => {
      if (msg.channel !== CHANNEL || !msg.payload) return;
      let parsed: unknown;
      try {
        parsed = JSON.parse(msg.payload);
      } catch (err) {
        logger.warn({ err, payload: msg.payload }, 'pg_listener.payload.parse_error');
        return;
      }
      if (!isTaskEventPayload(parsed)) {
        logger.warn({ payload: msg.payload }, 'pg_listener.payload.invalid');
        return;
      }
      eventBus.emit('task', parsed);
    });

    try {
      await client.connect();
      await client.query(`LISTEN ${CHANNEL}`);
      this.client = client;
      this.backoffMs = INITIAL_BACKOFF_MS;
      logger.info({ channel: CHANNEL }, 'pg_listener.listening');
    } catch (err) {
      logger.error({ err }, 'pg_listener.connect.failed');
      try {
        await client.end();
      } catch {
        // Zaten kopmuş
      }
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.stopping || this.reconnectTimer) return;
    const delay = this.backoffMs;
    this.backoffMs = Math.min(this.backoffMs * 2, MAX_BACKOFF_MS);
    logger.info({ delayMs: delay }, 'pg_listener.reconnect.scheduled');
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.connect();
    }, delay);
  }
}

export const pgListener = new PgListener();
