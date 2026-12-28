import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../../store';
import { useEntitlement } from '../../hooks/useEntitlement';
import { PageLoader } from '../ui/Spinner';

export function ProtectedRoute() {
  const { user, isLoading } = useAuthStore();
  if (isLoading) return <PageLoader />;
  if (!user)     return <Navigate to="/auth/login" replace />;
  return <Outlet />;
}

/** Sends signed-in users without an active plan to /billing once the paywall is enforced. */
export function RequireSubscription() {
  const { gated, ready, plan } = useEntitlement();
  if (!ready) return <PageLoader />;
  if (gated && plan === 'none') return <Navigate to="/billing" replace />;
  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { user, isLoading } = useAuthStore();
  if (isLoading) return <PageLoader />;
  if (user)      return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
