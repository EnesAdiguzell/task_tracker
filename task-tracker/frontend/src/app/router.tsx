import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { LoginPage } from '@/pages/LoginPage.tsx';
import { RegisterPage } from '@/pages/RegisterPage.tsx';
import { DashboardPage } from '@/pages/DashboardPage.tsx';
import { KanbanPage } from '@/pages/KanbanPage.tsx';
import { NodeMapPage } from '@/pages/NodeMapPage.tsx';
import { RequireAuth } from '@/features/auth/RequireAuth.tsx';
import { SseGate } from './SseGate.tsx';
import { AppShell } from './AppShell.tsx';
import { setUnauthorizedHandler } from '@/shared/api/httpClient.ts';

export function AppRouter(): JSX.Element {
  const navigate = useNavigate();
  useEffect(() => { setUnauthorizedHandler(() => navigate('/login', { replace: true })); }, [navigate]);

  return (
    <>
      <SseGate />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route element={<RequireAuth><AppShell /></RequireAuth>}>
          <Route index element={<DashboardPage />} />
          <Route path="kanban" element={<KanbanPage />} />
          <Route path="kanban/:parentId" element={<KanbanPage />} />
          <Route path="node-map" element={<NodeMapPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
