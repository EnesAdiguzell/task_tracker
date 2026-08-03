import type { PoolClient } from 'pg';
import { pool } from '../../db/pool.js';
import { UserRole } from '../../common/constants/user-role.enum.js';
import { toUserEntity, type UserRow } from './users.mapper.js';
import type { CreateUserParams, UserEntity } from './users.types.js';

type Runner = Pick<PoolClient, 'query'>;

const USER_COLUMNS =
  'id, email, full_name, password_hash, role, is_active, created_at, updated_at';

export class UsersRepository {
  async findById(id: string, client?: PoolClient): Promise<UserEntity | null> {
    const runner: Runner = client ?? pool;
    const { rows } = await runner.query<UserRow>(
      `SELECT ${USER_COLUMNS} FROM users WHERE id = $1 AND is_active = true LIMIT 1`,
      [id],
    );
    const row = rows[0];
    return row ? toUserEntity(row) : null;
  }

  async findByEmail(email: string, client?: PoolClient): Promise<UserEntity | null> {
    const runner: Runner = client ?? pool;
    const { rows } = await runner.query<UserRow>(
      `SELECT ${USER_COLUMNS} FROM users WHERE email = $1 AND is_active = true LIMIT 1`,
      [email],
    );
    const row = rows[0];
    return row ? toUserEntity(row) : null;
  }

  async create(params: CreateUserParams, client?: PoolClient): Promise<UserEntity> {
    const runner: Runner = client ?? pool;
    const role = params.role ?? UserRole.MEMBER;
    const { rows } = await runner.query<UserRow>(
      `INSERT INTO users (email, full_name, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING ${USER_COLUMNS}`,
      [params.email, params.fullName, params.passwordHash, role],
    );
    const row = rows[0];
    if (!row) throw new Error('User INSERT returned no row');
    return toUserEntity(row);
  }

  /**
   * Atanabilir kişi listesi için. Sadece aktif kullanıcılar.
   * Public DTO'ya controller katmanında çevirilecek.
   */
  async findAll(client?: PoolClient): Promise<UserEntity[]> {
    const runner: Runner = client ?? pool;
    const { rows } = await runner.query<UserRow>(
      `SELECT ${USER_COLUMNS}
         FROM users
        WHERE is_active = true
        ORDER BY full_name, email`,
    );
    return rows.map(toUserEntity);
  }
}
