import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuthStore } from '@/stores/authStore';

/** Route guard: pages inside need a logged-in user. */
export function RequireAuth() {
  const loggedIn = useAuthStore((s) => s.accessToken !== null);
  const location = useLocation();
  // Remember the page (e.g. an invite link) so login can return to it
  return loggedIn ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}
