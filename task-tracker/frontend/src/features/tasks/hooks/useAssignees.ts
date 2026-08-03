import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthContext.tsx';
import { httpClient } from '@/shared/api/httpClient.ts';

export interface AssigneeOption {
  id: string | null;
  label: string;
}

interface UsersResponse {
  users: Array<{
    id: string;
    email: string;
    fullName: string;
    role: string;
    createdAt?: string;
  }>;
}

/**
 * Atanabilir kişi listesi.
 * Backend GET /users endpoint'inden tüm aktif kullanıcıları çeker.
 * "Atanmamış" seçeneği her zaman ilk sırada.
 * Current user'ın yanında "(ben)" etiketi görünür.
 */
export function useAssignees(): { data: AssigneeOption[]; isLoading: boolean } {
  const { user: currentUser } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const res = await httpClient.get<UsersResponse>('/users');
      return res.users;
    },
    staleTime: 1000 * 60 * 5,
  });

  const options: AssigneeOption[] = [{ id: null, label: 'Atanmamış' }];

  if (data && data.length > 0) {
    for (const u of data) {
      const isMe = currentUser?.id === u.id;
      options.push({
        id: u.id,
        label: isMe ? `${u.fullName} (ben)` : u.fullName,
      });
    }
  } else if (currentUser) {
    // Users henüz yüklenmediyse en azından current user'ı göster
    options.push({
      id: currentUser.id,
      label: `${currentUser.fullName} (ben)`,
    });
  }

  return { data: options, isLoading };
}
