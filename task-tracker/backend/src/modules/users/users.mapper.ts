import { UserRole, isUserRole } from '../../common/constants/user-role.enum.js';
import type { UserEntity } from './users.types.js';

export interface UserRow {
  id: string;
  email: string;
  full_name: string;
  password_hash: string;
  role: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export function toUserEntity(row: UserRow): UserEntity {
  if (!isUserRole(row.role)) {
    throw new Error(`Invalid role stored in DB: ${row.role}`);
  }
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    passwordHash: row.password_hash,
    role: row.role,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface PublicUserDto {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  createdAt: string;
}

export function toPublicUserDto(user: UserEntity): PublicUserDto {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}
