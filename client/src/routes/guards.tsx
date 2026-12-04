import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/context/AuthContext';
import { PageLoader, ErrorState } from '@/components/ui/Feedback';
import type { Role } from '@/lib/types';

function SessionGate({ children }: { children: ReactNode }) {
  const { loading, error, retry, user } = useAuth();
  if (loading) return <PageLoader label="Checking your session" />;
  if (error && !user)
    return (
      <div className="grid min-h-dvh place-items-center">
        <ErrorState error={error} onRetry={retry} title="SkillBridge is unreachable" />
      </div>
    );
  return <>{children}</>;
}

/** Signed-in users only; remembers where they were going. */
export function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();
  return (
    <SessionGate>
      {user ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />}
    </SessionGate>
  );
}

/** Guests only (login/register): signed-in users go to their dashboard. */
export function GuestOnly() {
  const { user } = useAuth();
  return <SessionGate>{user ? <Navigate to="/dashboard" replace /> : <Outlet />}</SessionGate>;
}

/** Global-role gate. The backend enforces the same rule; this keeps users off pages they cannot use. */
export function RequireRole({ roles, children }: { roles: Role[]; children?: ReactNode }) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) return <Navigate to="/forbidden" replace />;
  return children ? <>{children}</> : <Outlet />;
}
