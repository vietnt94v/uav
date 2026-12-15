import { Suspense } from 'react';
import { NavLink, Outlet } from 'react-router';
import { Loading } from '@/components/States';
import { logout } from '@/lib/logout';
import { useAuthStore } from '@/stores/authStore';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200';

/** Header + page content. */
export function Layout() {
  const user = useAuthStore((s) => s.user);
  return (
    <div className="min-h-full">
      <header className="flex items-center gap-6 border-b border-slate-800 px-6 py-3">
        <span className="font-semibold">UAV</span>
        <nav className="flex gap-4 text-sm">
          <NavLink to="/lobby" className={linkClass}>
            Lobby
          </NavLink>
          <NavLink to="/history" className={linkClass}>
            History
          </NavLink>
          <NavLink to="/map" className={linkClass}>
            Map
          </NavLink>
        </nav>
        <span className="ml-auto text-sm text-slate-400">{user?.displayName}</span>
        <button className="btn-secondary" onClick={logout}>
          Log out
        </button>
      </header>
      <main className="mx-auto max-w-5xl p-6">
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
