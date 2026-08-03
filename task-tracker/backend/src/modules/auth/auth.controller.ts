import type { Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/async-handler.js';
import type { AuthService } from './auth.service.js';
import type {
  LoginBody,
  LogoutBody,
  RefreshBody,
  RegisterBody,
} from './auth.validation.js';
import type { SessionContext } from './auth.types.js';

export class AuthController {
  constructor(private readonly service: AuthService) {}

  register = asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as RegisterBody;
    const result = await this.service.register(body);
    res.status(201).json(result);
  });

  login = asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as LoginBody;
    const result = await this.service.login(body, extractSession(req));
    res.status(200).json(result);
  });

  refresh = asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as RefreshBody;
    const result = await this.service.refresh(body, extractSession(req));
    res.status(200).json(result);
  });

  logout = asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as LogoutBody;
    await this.service.logout(body.refreshToken);
    res.status(204).end();
  });
}

function extractSession(req: Request): SessionContext {
  const uaRaw = req.header('user-agent');
  return {
    userAgent: typeof uaRaw === 'string' ? uaRaw.slice(0, 500) : null,
    ipAddress: req.ip ?? null,
  };
}
