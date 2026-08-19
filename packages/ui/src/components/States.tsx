import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';
import { Button } from './Button';

export function Spinner({ size = 'md', className = '' }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  return (
    <span
      className={`es-spinner es-spinner--${size} ${className}`.trim()}
      role="status"
      aria-label="Loading"
    />
  );
}

export function LoadingBlock({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="es-spinner-block" role="status" aria-live="polite">
      <Spinner size="lg" />
      <span>{label}</span>
    </div>
  );
}

export interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  radius?: string;
  className?: string;
}

export function Skeleton({ width = '100%', height = 16, radius, className = '' }: SkeletonProps) {
  return (
    <span
      className={`es-skeleton ${className}`.trim()}
      style={{
        display: 'block',
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
        ...(radius ? { borderRadius: radius } : {}),
      }}
      aria-hidden="true"
    />
  );
}

export interface EmptyStateProps {
  title: string;
  message?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ title, message, icon, action }: EmptyStateProps) {
  return (
    <div className="es-state">
      <span className="es-state__icon">{icon ?? <Inbox size={22} aria-hidden="true" />}</span>
      <h3 className="es-state__title">{title}</h3>
      {message ? <p className="es-state__message">{message}</p> : null}
      {action ? <div className="es-state__actions">{action}</div> : null}
    </div>
  );
}

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  action?: ReactNode;
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Try again',
  action,
}: ErrorStateProps) {
  return (
    <div className="es-state es-state--error" role="alert">
      <span className="es-state__icon">
        <AlertTriangle size={22} aria-hidden="true" />
      </span>
      <h3 className="es-state__title">{title}</h3>
      <p className="es-state__message">{message}</p>
      {onRetry || action ? (
        <div className="es-state__actions">
          {onRetry ? (
            <Button variant="secondary" onClick={onRetry} leftIcon={<RefreshCw size={15} />}>
              {retryLabel}
            </Button>
          ) : null}
          {action}
        </div>
      ) : null}
    </div>
  );
}

export interface AsyncBoundaryProps<T> {
  loading: boolean;
  error: string | null;
  data: T | null | undefined;
  onRetry?: () => void;
  /** Rendered while loading — defaults to a centred spinner. */
  fallback?: ReactNode;
  /** Rendered when the resolved data is empty. */
  empty?: ReactNode;
  isEmpty?: (data: T) => boolean;
  children: (data: T) => ReactNode;
}

/**
 * One component that renders the loading / error / empty / success matrix, so
 * no screen in the app can accidentally show a blank rectangle.
 */
export function AsyncBoundary<T>({
  loading,
  error,
  data,
  onRetry,
  fallback,
  empty,
  isEmpty,
  children,
}: AsyncBoundaryProps<T>) {
  if (loading && data == null) return <>{fallback ?? <LoadingBlock />}</>;
  if (error && data == null) return <ErrorState message={error} {...(onRetry ? { onRetry } : {})} />;
  if (data == null) return <>{empty ?? <EmptyState title="Nothing here yet" />}</>;
  if (isEmpty?.(data)) return <>{empty ?? <EmptyState title="Nothing here yet" />}</>;
  return <>{children(data)}</>;
}
