import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext.tsx';
import { KanbanSearchInput } from '@/features/kanban/components/KanbanSearchInput.tsx';
import { cn } from '@/shared/lib/cn.ts';

export function AppShell(): JSX.Element {
  const { user, logout } = useAuth();
  return (
    <div className="flex h-screen bg-muted/20">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center gap-4 border-b bg-background px-6">
          <KanbanSearchInput />
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">{user?.fullName} · {user?.role}</span>
            <button onClick={() => void logout()} className="rounded-md border px-3 py-1 text-sm hover:bg-muted">Çıkış</button>
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function Sidebar(): JSX.Element {
  return (
    <aside className="flex w-56 shrink-0 flex-col border-r bg-background">
      <div className="flex h-14 items-center border-b px-6">
        <h1 className="text-base font-semibold">Task Tracker</h1>
      </div>
      <nav className="flex-1 space-y-1 p-3">
        <SidebarLink to="/" label="Dashboard" icon="🏠" end />
        <SidebarLink to="/kanban" label="Kanban" icon="📋" />
        <SidebarLink to="/node-map" label="Node Map" icon="🗺" />
      </nav>
    </aside>
  );
}

function SidebarLink({ to, label, icon, end }: { to: string; label: string; icon: string; end?: boolean; }): JSX.Element {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => cn('flex items-center gap-2 rounded-md px-3 py-2 text-sm transition', isActive ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
      <span aria-hidden>{icon}</span>{label}
    </NavLink>
  );
}
