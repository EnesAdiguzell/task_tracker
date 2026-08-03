import type { PoolClient } from 'pg';
import { pool } from '../../db/pool.js';
import type {
  InsertRefreshTokenParams,
  RefreshTokenEntity,
} from './auth.types.js';

interface RefreshTokenRow {
  id: string;
  user_id: string;
  token_hash: string;
  family_id: string;
  user_agent: string | null;
  ip_address: string | null;
  expires_at: Date;
  revoked_at: Date | null;
  replaced_by: string | null;
  created_at: Date;
}

function toRefreshTokenEntity(row: RefreshTokenRow): RefreshTokenEntity {
  return {
    id: row.id,
    userId: row.user_id,
    tokenHash: row.token_hash,
    familyId: row.family_id,
    userAgent: row.user_agent,
    ipAddress: row.ip_address,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
    replacedBy: row.replaced_by,
    createdAt: row.created_at,
  };
}

const REFRESH_COLUMNS = `
  id, user_id, token_hash, family_id, user_agent,
  host(ip_address) AS ip_address, expires_at, revoked_at, replaced_by, created_at
`;

export class AuthRepository {
  async insertRefreshToken(
    client: PoolClient,
    params: InsertRefreshTokenParams,
  ): Promise<RefreshTokenEntity> {
    const { rows } = await client.query<RefreshTokenRow>(
      `INSERT INTO refresh_tokens
         (user_id, token_hash, family_id, user_agent, ip_address, expires_at)
       VALUES ($1, $2, $3, $4, $5::inet, $6)
       RETURNING ${REFRESH_COLUMNS}`,
      [
        params.userId,
        params.tokenHash,
        params.familyId,
        params.userAgent,
        params.ipAddress,
        params.expiresAt,
      ],
    );
    const row = rows[0];
    if (!row) throw new Error('refresh_tokens INSERT returned no row');
    return toRefreshTokenEntity(row);
  }

  async findByHashForUpdate(
    client: PoolClient,
    tokenHash: string,
  ): Promise<RefreshTokenEntity | null> {
    const { rows } = await client.query<RefreshTokenRow>(
      `SELECT ${REFRESH_COLUMNS}
         FROM refresh_tokens
        WHERE token_hash = $1
        FOR UPDATE`,
      [tokenHash],
    );
    const row = rows[0];
    return row ? toRefreshTokenEntity(row) : null;
  }

  async revokeById(
    client: PoolClient,
    id: string,
    replacedBy: string | null,
  ): Promise<void> {
    await client.query(
      `UPDATE refresh_tokens
          SET revoked_at = NOW(), replaced_by = $2
        WHERE id = $1
          AND revoked_at IS NULL`,
      [id, replacedBy],
    );
  }

  async revokeFamily(client: PoolClient, familyId: string): Promise<number> {
    const { rowCount } = await client.query(
      `UPDATE refresh_tokens
          SET revoked_at = NOW()
        WHERE family_id = $1
          AND revoked_at IS NULL`,
      [familyId],
    );
    return rowCount ?? 0;
  }

  async revokeByHash(tokenHash: string): Promise<string | null> {
    const { rows } = await pool.query<{ family_id: string }>(
      `UPDATE refresh_tokens
          SET revoked_at = NOW()
        WHERE token_hash = $1
          AND revoked_at IS NULL
        RETURNING family_id`,
      [tokenHash],
    );
    return rows[0]?.family_id ?? null;
  }
}
