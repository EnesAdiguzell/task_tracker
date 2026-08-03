import { createHash, randomBytes, randomUUID } from 'node:crypto';
import {
  ConflictError,
  UnauthorizedError,
} from '../../common/errors/index.js';
import { withTransaction } from '../../db/pool.js';
import { logger } from '../../config/logger.js';
import { UserRole } from '../../common/constants/user-role.enum.js';
import { UsersRepository } from '../users/users.repository.js';
import { toPublicUserDto } from '../users/users.mapper.js';
import type { UserEntity } from '../users/users.types.js';
import { AuthRepository } from './auth.repository.js';
import { PasswordHasher } from './password.hasher.js';
import { JwtService } from './jwt.service.js';
import type {
  AuthResponseDto,
  LoginRequestDto,
  RefreshRequestDto,
  RegisterRequestDto,
  RegisterResponseDto,
} from './auth.dto.js';
import type { SessionContext } from './auth.types.js';

const REFRESH_TOKEN_BYTES = 32;

function generateRefreshToken(): string {
  return randomBytes(REFRESH_TOKEN_BYTES).toString('hex');
}

function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly refreshTokens: AuthRepository,
    private readonly hasher: PasswordHasher,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterRequestDto): Promise<RegisterResponseDto> {
    const existing = await this.users.findByEmail(dto.email);
    if (existing) {
      throw new ConflictError('Email already registered', {
        reason: 'EMAIL_TAKEN',
      });
    }

    const passwordHash = await this.hasher.hash(dto.password);
    const user = await this.users.create({
      email: dto.email,
      fullName: dto.fullName,
      passwordHash,
      role: UserRole.MEMBER,
    });

    return { user: toPublicUserDto(user) };
  }

  async login(dto: LoginRequestDto, session: SessionContext): Promise<AuthResponseDto> {
    const user = await this.users.findByEmail(dto.email);

    const isValid = user
      ? await this.hasher.verify(user.passwordHash, dto.password)
      : await this.hasher.verify(DUMMY_HASH, dto.password).then(() => false);

    if (!user || !isValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    return this.issueTokens(user, randomUUID(), session);
  }

  async refresh(dto: RefreshRequestDto, session: SessionContext): Promise<AuthResponseDto> {
    const presentedHash = hashToken(dto.refreshToken);

    return withTransaction(async (client) => {
      const existing = await this.refreshTokens.findByHashForUpdate(client, presentedHash);

      if (!existing) {
        throw new UnauthorizedError('Invalid refresh token');
      }

      if (existing.revokedAt !== null) {
        logger.warn(
          { userId: existing.userId, familyId: existing.familyId },
          'auth.refresh.reuse_detected',
        );
        await this.refreshTokens.revokeFamily(client, existing.familyId);
        throw new UnauthorizedError('Refresh token reuse detected');
      }

      if (existing.expiresAt.getTime() <= Date.now()) {
        throw new UnauthorizedError('Refresh token expired');
      }

      const user = await this.users.findById(existing.userId, client);
      if (!user) {
        await this.refreshTokens.revokeFamily(client, existing.familyId);
        throw new UnauthorizedError('User no longer active');
      }

      const rawNewToken = generateRefreshToken();
      const newHash = hashToken(rawNewToken);
      const expiresAt = this.jwt.computeRefreshExpiry();

      const inserted = await this.refreshTokens.insertRefreshToken(client, {
        userId: user.id,
        tokenHash: newHash,
        familyId: existing.familyId,
        userAgent: session.userAgent,
        ipAddress: session.ipAddress,
        expiresAt,
      });

      await this.refreshTokens.revokeById(client, existing.id, inserted.id);

      const access = this.jwt.signAccessToken({
        sub: user.id,
        email: user.email,
        role: user.role,
      });

      return {
        user: toPublicUserDto(user),
        accessToken: access.token,
        refreshToken: rawNewToken,
        expiresIn: access.expiresIn,
      };
    }, { actorId: undefined });
  }

  async logout(refreshToken: string): Promise<void> {
    const presentedHash = hashToken(refreshToken);
    const familyId = await this.refreshTokens.revokeByHash(presentedHash);
    if (familyId) {
      await withTransaction(async (client) => {
        await this.refreshTokens.revokeFamily(client, familyId);
      });
    }
  }

  private async issueTokens(
    user: UserEntity,
    familyId: string,
    session: SessionContext,
  ): Promise<AuthResponseDto> {
    const rawToken = generateRefreshToken();
    const tokenHash = hashToken(rawToken);
    const expiresAt = this.jwt.computeRefreshExpiry();

    await withTransaction(async (client) => {
      await this.refreshTokens.insertRefreshToken(client, {
        userId: user.id,
        tokenHash,
        familyId,
        userAgent: session.userAgent,
        ipAddress: session.ipAddress,
        expiresAt,
      });
    });

    const access = this.jwt.signAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      user: toPublicUserDto(user),
      accessToken: access.token,
      refreshToken: rawToken,
      expiresIn: access.expiresIn,
    };
  }
}

const DUMMY_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHRzYWx0c2FsdA$0Uf3rL8mUwGa8kK7oM8pF+Vf3TnZq7oM4dP2XoLQoS0';
