import type { Server } from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { closePool, pool } from './db/pool.js';
import { pgListener } from './modules/events/pg-listener.js';
import { sseService } from './modules/events/sse.service.js';

async function main(): Promise<void> {
  await pool.query('SELECT 1');
  logger.info('db.connected');

  sseService.start();
  await pgListener.start();

  const app = createApp();
  const server: Server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'server.listening');
  });

  registerShutdown(server);
}

function registerShutdown(server: Server): void {
  let shuttingDown = false;

  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'server.shutdown.start');

    const forceExit = setTimeout(() => {
      logger.error('server.shutdown.forced');
      process.exit(1);
    }, 15_000);
    forceExit.unref();

    server.close((err) => {
      if (err) logger.error({ err }, 'server.close.error');
    });

    try {
      await sseService.stop();
      await pgListener.stop();
      await closePool();
      logger.info('server.shutdown.complete');
      process.exit(0);
    } catch (err) {
      logger.error({ err }, 'server.shutdown.error');
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    logger.error({ reason }, 'process.unhandledRejection');
  });
  process.on('uncaughtException', (err) => {
    logger.fatal({ err }, 'process.uncaughtException');
    void shutdown('SIGTERM');
  });
}

main().catch((err) => {
  logger.fatal({ err }, 'server.bootstrap.failed');
  process.exit(1);
});
