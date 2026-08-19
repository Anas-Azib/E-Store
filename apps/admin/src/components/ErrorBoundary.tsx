import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ErrorState } from '@estore/ui';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Last line of defence: a render crash shows a recoverable message instead of a
 * blank page. Details go to the console, never to the user.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled UI error', error, info.componentStack);
  }

  override render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="page">
          <ErrorState
            title="This page ran into a problem"
            message="Something in the interface failed to render. Reloading usually clears it."
            onRetry={() => window.location.reload()}
            retryLabel="Reload page"
          />
        </div>
      );
    }
    return this.props.children;
  }
}
