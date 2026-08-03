import type { PublicUserDto } from '../users/users.mapper.js';

export interface RegisterRequestDto {
  email: string;
  password: string;
  fullName: string;
}

export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface RefreshRequestDto {
  refreshToken: string;
}

export interface LogoutRequestDto {
  refreshToken: string;
}

export interface AuthResponseDto {
  user: PublicUserDto;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface RegisterResponseDto {
  user: PublicUserDto;
}
