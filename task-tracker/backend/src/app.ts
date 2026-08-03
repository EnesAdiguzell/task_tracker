import express, { type Application, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { requestContext } from './middleware/request-context.js';
import { errorMiddleware } from './middleware/error.middleware.js';
import { NotFoundError } from './common/errors/index.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createTasksRouter } from './modules/tasks/tasks.routes.js';
import { createUsersRouter } from './modules/users/users.routes.js';
import { createEventsRouter } from './modules/events/sse.routes.js';

export function createApp(): Application {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    }),
  );

  app.use(requestContext);
  app.use(
    pinoHttp({
      logger,
      customProps: (req) => ({ requestId: (req as Request).requestId }),
      autoLogging: {
        ignore: (req) =>
          req.url === '/health' ||
          (req.url ?? '').startsWith('/api/v1/events'),
      },
    }),
  );

  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/v1/auth', createAuthRouter());
  app.use('/api/v1/tasks', createTasksRouter());
app.use('/api/v1/users', createUsersRouter());
  app.use('/api/v1/events', createEventsRouter());

  app.use((req, _res, next) => {
    next(new NotFoundError('Route', `${req.method} ${req.originalUrl}`));
  });

  app.use(errorMiddleware);

  return app;
}
