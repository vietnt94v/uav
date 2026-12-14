import { Suspense } from 'react';
import { NavLink, Outlet } from 'react-router';
import { Loading } from '@/components/States';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200';

/** Header + page content. */
export function Layout() {
  return (
    <div className="min-h-full">
      <header className="flex items-center gap-6 border-b border-slate-800 px-6 py-3">
        <span className="font-semibold">UAV</span>
        <nav className="flex gap-4 text-sm">
          <NavLink to="/map" className={linkClass}>
            Map
          </NavLink>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl p-6">
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
