import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { JwtService } from '../auth/jwt.service.js';
import { SseController } from './sse.controller.js';
import { sseService } from './sse.service.js';

export function createEventsRouter(): Router {
  const router = Router();
  const jwt = new JwtService();
  const controller = new SseController(sseService, jwt);

  router.post('/ticket', requireAuth, controller.issueTicket);
  router.get('/', controller.stream);

  return router;
}
