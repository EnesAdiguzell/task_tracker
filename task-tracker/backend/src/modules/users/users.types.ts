import type { UserRole } from '../../common/constants/user-role.enum.js';

export interface UserEntity {
  readonly id: string;
  readonly email: string;
  readonly fullName: string;
  readonly passwordHash: string;
  readonly role: UserRole;
  readonly isActive: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CreateUserParams {
  email: string;
  fullName: string;
  passwordHash: string;
  role?: UserRole;
}
