import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { UsersController } from './users.controller.js';
import { UsersRepository } from './users.repository.js';

export function createUsersRouter(): Router {
  const router = Router();
  const repo = new UsersRepository();
  const controller = new UsersController(repo);

  router.use(requireAuth);
  router.get('/', controller.list);

  return router;
}
