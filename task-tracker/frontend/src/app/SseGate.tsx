import { useEffect } from 'react';
import { useAuth } from '@/features/auth/AuthContext.tsx';
import { connectSseStream } from '@/shared/api/sseClient.ts';

export function SseGate(): null {
  const { status } = useAuth();

  useEffect(() => {
    if (status !== 'authenticated') return;
    const connection = connectSseStream();
    return () => connection.close();
  }, [status]);

  return null;
}
