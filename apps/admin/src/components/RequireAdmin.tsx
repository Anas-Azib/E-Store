import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { LoadingBlock } from '@estore/ui';
import { useAdminAuth } from '../store/AdminAuthProvider';

/**
 * UI-level guard. It hides screens from non-admins, but the real enforcement is
 * server-side: every `/api/admin/*` route re-checks `admin_users` on each call.
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { session, admin, initializing } = useAdminAuth();
  const location = useLocation();

  if (initializing) {
    return (
      <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}>
        <LoadingBlock label="Verifying administrator access…" />
      </div>
    );
  }

  if (!session || !admin) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}
