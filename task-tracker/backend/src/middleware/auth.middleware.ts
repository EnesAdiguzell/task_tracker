import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError, ForbiddenError } from '../common/errors/index.js';
import type { UserRole } from '../common/constants/user-role.enum.js';
import { JwtService } from '../modules/auth/jwt.service.js';

const jwtService = new JwtService();

const BEARER_PREFIX = 'Bearer ';

export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  try {
    const header = req.header('authorization');
    if (!header || !header.startsWith(BEARER_PREFIX)) {
      throw new UnauthorizedError('Missing Bearer token');
    }
    const token = header.slice(BEARER_PREFIX.length).trim();
    if (!token) {
      throw new UnauthorizedError('Empty Bearer token');
    }
    const payload = jwtService.verifyAccessToken(token);
    req.user = {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRoles(...allowed: readonly UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }
    if (!allowed.includes(req.user.role)) {
      return next(new ForbiddenError(`Requires one of: ${allowed.join(', ')}`));
    }
    next();
  };
}
