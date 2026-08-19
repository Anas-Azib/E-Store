import { useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Mail } from 'lucide-react';
import { Button, IconButton, Input, useGsapContext, useToast } from '@estore/ui';
import { formatZodErrors, signInSchema, signUpSchema } from '@estore/types';
import { gsap, prefersReducedMotion } from '../lib/gsap';
import { usePageMeta } from '../hooks/usePageMeta';
import { useAuth } from '../store/AuthProvider';
import { Wordmark } from '../components/common/Wordmark';

type Mode = 'signin' | 'signup';

export function AuthPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { user, initializing, signIn, signUp } = useAuth();

  const [mode, setMode] = useState<Mode>('signin');
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [values, setValues] = useState({ full_name: '', email: '', password: '', phone: '' });

  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/';

  usePageMeta(
    mode === 'signin' ? 'Sign in — techPlus' : 'Create an account — techPlus',
    'Sign in to keep your cart, addresses and orders together.',
  );

  useGsapContext(
    () => {
      if (prefersReducedMotion()) return;
      gsap.from('[data-auth-reveal]', {
        opacity: 0,
        y: 18,
        duration: 0.55,
        stagger: 0.06,
        ease: 'power3.out',
        clearProps: 'transform',
      });
    },
    rootRef,
    [mode],
  );

  if (!initializing && user) return <Navigate to={redirectTo} replace />;

  const setField = (key: keyof typeof values) => (value: string) =>
    setValues((current) => ({ ...current, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const schema = mode === 'signin' ? signInSchema : signUpSchema;
    const parsed = schema.safeParse(
      mode === 'signin'
        ? { email: values.email, password: values.password }
        : values,
    );

    if (!parsed.success) {
      setFieldErrors(formatZodErrors(parsed.error));
      return;
    }

    setPending(true);
    try {
      if (mode === 'signin') {
        await signIn(parsed.data as { email: string; password: string });
        toast.success('Welcome back');
        navigate(redirectTo, { replace: true });
      } else {
        const result = await signUp(parsed.data as never);
        if (result.needsEmailConfirmation) {
          setMode('signin');
          setFormError(null);
          toast.info(
            'Check your inbox',
            'Confirm your email address, then sign in with the same details.',
          );
        } else {
          toast.success('Account created', 'You are signed in.');
          navigate(redirectTo, { replace: true });
        }
      }
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Authentication failed.');
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="auth" ref={rootRef}>
      <div className="auth__panel" data-auth-reveal>
        <Link to="/" className="auth__brand">
          <Wordmark />
        </Link>

        <h1 className="auth__title">
          {mode === 'signin' ? 'Sign in to techPlus' : 'Create your techPlus account'}
        </h1>
        <p className="auth__lede">
          {mode === 'signin'
            ? 'Your cart, saved addresses and digital codes live with your account.'
            : 'An account is how we make sure a digital code is only ever shown to the person who bought it.'}
        </p>

        <form className="auth__form" onSubmit={submit} noValidate>
          {mode === 'signup' ? (
            <Input
              label="Full name"
              required
              autoComplete="name"
              value={values.full_name}
              onChange={(event) => setField('full_name')(event.target.value)}
              error={fieldErrors.full_name}
            />
          ) : null}

          <Input
            label="Email"
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            icon={<Mail size={15} />}
            value={values.email}
            onChange={(event) => setField('email')(event.target.value)}
            error={fieldErrors.email}
          />

          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            value={values.password}
            onChange={(event) => setField('password')(event.target.value)}
            error={fieldErrors.password}
            hint={mode === 'signup' ? 'At least 8 characters, with a letter and a number.' : undefined}
            action={
              <IconButton
                label={showPassword ? 'Hide password' : 'Show password'}
                size="sm"
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </IconButton>
            }
          />

          {mode === 'signup' ? (
            <Input
              label="Phone (optional)"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              value={values.phone}
              onChange={(event) => setField('phone')(event.target.value)}
              error={fieldErrors.phone}
            />
          ) : null}

          {formError ? (
            <p className="notice notice--danger" role="alert">
              <span>{formError}</span>
            </p>
          ) : null}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            block
            loading={pending}
            rightIcon={<ArrowRight size={16} />}
          >
            {mode === 'signin' ? 'Sign in' : 'Create account'}
          </Button>
        </form>

        {/* The sign-up switch lives only here — the navbar never offers it. */}
        <p className="auth__switch">
          {mode === 'signin' ? "Don't have an account?" : 'Already have an account?'}{' '}
          <button
            type="button"
            className="link-inline"
            onClick={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin');
              setFormError(null);
              setFieldErrors({});
            }}
          >
            {mode === 'signin' ? 'Sign up' : 'Sign in'}
          </button>
        </p>
      </div>

      <aside className="auth__aside" aria-hidden="true">
        <div className="auth__aside-grid" />
        <div className="auth__aside-content">
          <p className="u-eyebrow">Why an account</p>
          <ul className="auth__points">
            <li>
              <strong>Your cart follows you.</strong> It is stored server-side, not in this browser.
            </li>
            <li>
              <strong>Codes stay private.</strong> A digital key is released to exactly one buyer.
            </li>
            <li>
              <strong>Addresses are saved once.</strong> Reuse them at every future checkout.
            </li>
            <li>
              <strong>Order history stays accurate.</strong> Names and prices are snapshotted at
              purchase time.
            </li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
