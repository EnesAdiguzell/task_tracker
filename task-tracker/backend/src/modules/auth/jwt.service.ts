import jwt, { type SignOptions, type JwtPayload } from 'jsonwebtoken';
import ms, { type StringValue } from 'ms';
import { env } from '../../config/env.js';
import { UnauthorizedError } from '../../common/errors/index.js';
import { isUserRole } from '../../common/constants/user-role.enum.js';
import type { JwtAccessPayload } from './auth.types.js';

const ISSUER = 'task-tracker';
const AUDIENCE = 'task-tracker-web';

const SCOPE_ACCESS = 'access';
const SCOPE_SSE_TICKET = 'sse';
const SSE_TICKET_TTL_SEC = 30;

export interface SseTicketPayload {
  readonly userId: string;
}

export class JwtService {
  private readonly accessSecret: string = env.JWT_ACCESS_SECRET;
  private readonly accessTtl: string = env.JWT_ACCESS_TTL;
  private readonly refreshTtl: string = env.JWT_REFRESH_TTL;

  signAccessToken(payload: JwtAccessPayload): { token: string; expiresIn: number } {
    const options: SignOptions = {
      expiresIn: this.accessTtl as SignOptions['expiresIn'],
      issuer: ISSUER,
      audience: AUDIENCE,
      subject: payload.sub,
    };
    const token = jwt.sign(
      { email: payload.email, role: payload.role, scope: SCOPE_ACCESS },
      this.accessSecret,
      options,
    );
    return { token, expiresIn: this.ttlToSeconds(this.accessTtl) };
  }

  verifyAccessToken(token: string): JwtAccessPayload {
    let decoded: JwtPayload | string;
    try {
      decoded = jwt.verify(token, this.accessSecret, {
        issuer: ISSUER,
        audience: AUDIENCE,
      });
    } catch {
      throw new UnauthorizedError('Invalid or expired access token');
    }
    if (typeof decoded === 'string' || typeof decoded.sub !== 'string') {
      throw new UnauthorizedError('Malformed access token');
    }
    const claims = decoded as JwtPayload & Record<string, unknown>;
    if (claims.scope !== SCOPE_ACCESS) {
      throw new UnauthorizedError('Token scope mismatch');
    }
    const { email, role } = claims;
    if (typeof email !== 'string' || !isUserRole(role)) {
      throw new UnauthorizedError('Malformed access token payload');
    }
    return { sub: decoded.sub, email, role };
  }

  signSseTicket(userId: string): { ticket: string; expiresIn: number } {
    const token = jwt.sign(
      { scope: SCOPE_SSE_TICKET },
      this.accessSecret,
      {
        subject: userId,
        issuer: ISSUER,
        audience: AUDIENCE,
        expiresIn: SSE_TICKET_TTL_SEC,
      },
    );
    return { ticket: token, expiresIn: SSE_TICKET_TTL_SEC };
  }

  verifySseTicket(token: string): SseTicketPayload {
    let decoded: JwtPayload | string;
    try {
      decoded = jwt.verify(token, this.accessSecret, {
        issuer: ISSUER,
        audience: AUDIENCE,
      });
    } catch {
      throw new UnauthorizedError('Invalid or expired SSE ticket');
    }
    if (typeof decoded === 'string' || typeof decoded.sub !== 'string') {
      throw new UnauthorizedError('Malformed SSE ticket');
    }
    const scope = (decoded as Record<string, unknown>).scope;
    if (scope !== SCOPE_SSE_TICKET) {
      throw new UnauthorizedError('Ticket scope mismatch');
    }
    return { userId: decoded.sub };
  }

  computeRefreshExpiry(from: Date = new Date()): Date {
    return new Date(from.getTime() + ms(this.refreshTtl as StringValue));
  }

  private ttlToSeconds(ttl: string): number {
    return Math.floor(ms(ttl as StringValue) / 1000);
  }
}
