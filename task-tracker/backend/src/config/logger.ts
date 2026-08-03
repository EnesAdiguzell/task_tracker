import pino, { type Logger } from 'pino';
import { env, isProduction } from './env.js';

/**
 * Uygulama genelinde tek logger instance'ı.
 * Development'ta pino-pretty ile insan-okunur, production'da ham JSON
 * (log aggregator'lar için).
 */
export const logger: Logger = pino({
  level: env.LOG_LEVEL,
  base: { service: 'task-tracker-backend' },
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      '*.password',
      '*.password_hash',
      '*.token',
      '*.refreshToken',
    ],
    censor: '[REDACTED]',
  },
  ...(isProduction
    ? {}
    : {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:HH:MM:ss.l',
            ignore: 'pid,hostname,service',
          },
        },
      }),
});
