import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuthStore } from '@/stores/authStore';

/** Route guard: pages inside need a logged-in user. Remembers the page so login can return to it. */
export function RequireAuth() {
  const loggedIn = useAuthStore((s) => s.accessToken !== null);
  const location = useLocation();
  return loggedIn ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}
