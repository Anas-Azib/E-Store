import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { LoadingBlock } from '@estore/ui';
import { useAuth } from '../../store/AuthProvider';

/**
 * Route guard for customer-only screens. This is a convenience for the UI —
 * the API independently rejects any unauthenticated request, so hiding a route
 * is never the only thing protecting data.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return (
      <div className="page">
        <LoadingBlock label="Checking your session…" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  return <>{children}</>;
}
