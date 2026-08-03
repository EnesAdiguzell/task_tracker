import { Router } from 'express';
import { validate } from '../../middleware/validation.middleware.js';
import { UsersRepository } from '../users/users.repository.js';
import { AuthRepository } from './auth.repository.js';
import { PasswordHasher } from './password.hasher.js';
import { JwtService } from './jwt.service.js';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import {
  loginBodySchema,
  logoutBodySchema,
  refreshBodySchema,
  registerBodySchema,
} from './auth.validation.js';

export function createAuthRouter(): Router {
  const router = Router();

  const usersRepo = new UsersRepository();
  const authRepo = new AuthRepository();
  const hasher = new PasswordHasher();
  const jwt = new JwtService();

  const service = new AuthService(usersRepo, authRepo, hasher, jwt);
  const controller = new AuthController(service);

  router.post('/register', validate({ body: registerBodySchema }), controller.register);
  router.post('/login', validate({ body: loginBodySchema }), controller.login);
  router.post('/refresh', validate({ body: refreshBodySchema }), controller.refresh);
  router.post('/logout', validate({ body: logoutBodySchema }), controller.logout);

  return router;
}
