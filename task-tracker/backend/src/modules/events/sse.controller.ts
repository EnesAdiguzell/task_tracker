import type { NextFunction, Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/async-handler.js';
import { UnauthorizedError } from '../../common/errors/index.js';
import { logger } from '../../config/logger.js';
import type { JwtService } from '../auth/jwt.service.js';
import type { SseService } from './sse.service.js';

export class SseController {
  constructor(
    private readonly sse: SseService,
    private readonly jwt: JwtService,
  ) {}

  issueTicket = asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const { ticket, expiresIn } = this.jwt.signSseTicket(req.user.id);
    res.status(200).json({ ticket, expiresIn });
  });

  stream = (req: Request, res: Response, next: NextFunction): void => {
    const ticket = typeof req.query.ticket === 'string' ? req.query.ticket : null;
    if (!ticket) {
      next(new UnauthorizedError('Missing SSE ticket'));
      return;
    }

    let userId: string;
    try {
      ({ userId } = this.jwt.verifySseTicket(ticket));
    } catch (err) {
      next(err);
      return;
    }

    const clientId = this.sse.register(userId, res);

    const cleanup = (): void => this.sse.unregister(clientId);
    req.on('close', cleanup);
    req.on('aborted', cleanup);
    res.on('close', cleanup);
    res.on('error', (err) => {
      logger.warn({ err, clientId }, 'sse.stream.res_error');
      cleanup();
    });
  };
}
