import type { UserRole } from '../../common/constants/user-role.enum.js';

export interface JwtAccessPayload {
  readonly sub: string;
  readonly email: string;
  readonly role: UserRole;
}

export interface RefreshTokenEntity {
  readonly id: string;
  readonly userId: string;
  readonly tokenHash: string;
  readonly familyId: string;
  readonly userAgent: string | null;
  readonly ipAddress: string | null;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
  readonly replacedBy: string | null;
  readonly createdAt: Date;
}

export interface InsertRefreshTokenParams {
  userId: string;
  tokenHash: string;
  familyId: string;
  userAgent: string | null;
  ipAddress: string | null;
  expiresAt: Date;
}

export interface SessionContext {
  readonly userAgent: string | null;
  readonly ipAddress: string | null;
}
