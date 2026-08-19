import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { LogIn, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Button, Input } from '@estore/ui';
import { usePageMeta } from '../hooks/usePageMeta';
import { useAdminAuth } from '../store/AdminAuthProvider';

export function LoginPage() {
  const location = useLocation();
  const { session, admin, accessDenied, initializing, signIn, signOut } = useAdminAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  usePageMeta('Sign in — techPlus Admin');

  const from = (location.state as { from?: string } | null)?.from ?? '/';
  if (!initializing && session && admin) return <Navigate to={from} replace />;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      await signIn(email.trim(), password);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Sign in failed.');
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="login">
      <div className="login__card">
        <span className="login__badge">
          <ShieldCheck size={20} aria-hidden="true" />
        </span>
        <h1 className="login__title">techPlus administration</h1>
        <p className="login__lede">
          Sign in with an account that is registered in <code>admin_users</code>. Access is decided by
          the database, not by this page.
        </p>

        {accessDenied ? (
          <div className="login__denied" role="alert">
            <ShieldAlert size={18} aria-hidden="true" />
            <div>
              <strong>Access denied</strong>
              <p>{accessDenied}</p>
              <Button size="sm" variant="outline" onClick={() => void signOut()}>
                Sign in as someone else
              </Button>
            </div>
          </div>
        ) : null}

        <form className="login__form" onSubmit={submit} noValidate>
          <Input
            label="Email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Input
            label="Password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />

          {error ? (
            <p className="notice notice--danger" role="alert">
              <span>{error}</span>
            </p>
          ) : null}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            block
            loading={pending}
            leftIcon={<LogIn size={16} />}
          >
            Sign in
          </Button>
        </form>

        <p className="login__foot">
          Every request from this dashboard is re-authorised on the server. Signing in here grants
          nothing on its own.
        </p>
      </div>

      <div className="login__aside" aria-hidden="true">
        <div className="login__grid" />
      </div>
    </div>
  );
}
