import { httpClient } from '@/shared/api/httpClient.ts';
import type { AuthResponse, RegisterResponse } from '@/shared/types/api.ts';

export const authApi = {
  login(email: string, password: string): Promise<AuthResponse> {
    return httpClient.post<AuthResponse>('/auth/login', { email, password });
  },

  register(email: string, password: string, fullName: string): Promise<RegisterResponse> {
    return httpClient.post<RegisterResponse>('/auth/register', {
      email,
      password,
      fullName,
    });
  },

  logout(refreshToken: string): Promise<void> {
    return httpClient.post<void>(
      '/auth/logout',
      { refreshToken },
      { skipAuthRefresh: true },
    );
  },
};
