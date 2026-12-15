import { Navigate, Outlet } from 'react-router';
import { useAuthStore } from '@/stores/authStore';

/** Route guard: pages inside need a logged-in user. */
export function RequireAuth() {
  const loggedIn = useAuthStore((s) => s.accessToken !== null);
  return loggedIn ? <Outlet /> : <Navigate to="/login" replace />;
}
