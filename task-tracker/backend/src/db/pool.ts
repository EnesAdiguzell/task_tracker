import pg, { type Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

const { Pool: PgPool } = pg;

/**
 * PostgreSQL bağlantı havuzu — process başına tek instance.
 * Doğrudan `pool.query()` çağırmak yerine `query()` / `withTransaction()`
 * helper'larını kullanırız; bu helper'lar audit trigger'ının ihtiyaç
 * duyduğu session variable'ları set etmemizi kolaylaştırır.
 */
export const pool: Pool = new PgPool({
  connectionString: env.DATABASE_URL,
  max: env.DB_POOL_MAX,
  idleTimeoutMillis: env.DB_IDLE_TIMEOUT_MS,
  statement_timeout: env.DB_STATEMENT_TIMEOUT_MS,
});

pool.on('error', (err) => {
  // Bir idle client'ta hata olursa süreç sağlıklı kalır ama loglarız.
  logger.error({ err }, 'Unexpected error on idle pg client');
});

/**
 * Basit read/write sorgular için. Tek statement, tek transaction.
 */
export async function query<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params?: readonly unknown[],
): Promise<QueryResult<T>> {
  const start = Date.now();
  try {
    const result = await pool.query<T>(sql, params as unknown[]);
    logger.debug(
      { sql: sql.slice(0, 120), duration: Date.now() - start, rows: result.rowCount },
      'db.query',
    );
    return result;
  } catch (err) {
    logger.error({ err, sql: sql.slice(0, 120) }, 'db.query.failed');
    throw err;
  }
}

export interface TransactionContext {
  /** İsteği yapan kullanıcı (audit trigger buraya bakar). */
  actorId?: string;
  /** İzleme için request id (audit_logs.request_id). */
  requestId?: string;
}

/**
 * Transaction helper. Verilen fn içinde birden fazla sorgu çalıştırılabilir;
 * hata fırlarsa otomatik ROLLBACK, aksi halde COMMIT.
 *
 * `SET LOCAL` ile session variable'lar transaction scope'unda tutulur —
 * bu değerleri `tasks_write_audit()` trigger'ı okur ve audit_logs'a yazar.
 */
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
  ctx: TransactionContext = {},
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    if (ctx.actorId) {
      await client.query('SELECT set_config($1, $2, true)', [
        'app.current_user_id',
        ctx.actorId,
      ]);
    }
    if (ctx.requestId) {
      await client.query('SELECT set_config($1, $2, true)', [
        'app.request_id',
        ctx.requestId,
      ]);
    }

    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      logger.error({ err: rollbackErr }, 'db.rollback.failed');
    }
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Graceful shutdown için. server.ts SIGTERM'de çağırır.
 */
export async function closePool(): Promise<void> {
  await pool.end();
}
