import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { getErrorMessage, isAppError } from '@estore/utils';
import { supabase } from '../lib/supabase';
import { adminApi, type AdminSession } from '../services/admin';

interface AdminAuthValue {
  session: Session | null;
  admin: AdminSession | null;
  initializing: boolean;
  /** Set when a valid user signs in but is not in `admin_users`. */
  accessDenied: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthValue | null>(null);

/**
 * Admin identity comes from Supabase Auth; admin *authority* comes from the
 * API, which checks the `admin_users` table. A signed-in non-admin gets a clear
 * refusal rather than a hidden page.
 */
export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [admin, setAdmin] = useState<AdminSession | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [accessDenied, setAccessDenied] = useState<string | null>(null);

  const verify = useCallback(async (activeSession: Session | null) => {
    if (!activeSession) {
      setAdmin(null);
      setAccessDenied(null);
      return;
    }
    try {
      setAdmin(await adminApi.session());
      setAccessDenied(null);
    } catch (error) {
      setAdmin(null);
      if (isAppError(error) && error.code === 'FORBIDDEN') {
        setAccessDenied(
          'This account is not registered as a store administrator. Ask a super admin to add you to admin_users.',
        );
      } else {
        setAccessDenied(getErrorMessage(error, 'We could not verify your administrator access.'));
      }
    }
  }, []);

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        setSession(data.session);
        await verify(data.session);
      })
      .finally(() => {
        if (active) setInitializing(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      void verify(nextSession);
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [verify]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      throw new Error(
        error.message.toLowerCase().includes('invalid login credentials')
          ? 'That email and password combination did not match an account.'
          : error.message,
      );
    }
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setAdmin(null);
    setAccessDenied(null);
  }, []);

  const value = useMemo<AdminAuthValue>(
    () => ({
      session,
      admin,
      initializing,
      accessDenied,
      signIn,
      signOut,
      refresh: () => verify(session),
    }),
    [session, admin, initializing, accessDenied, signIn, signOut, verify],
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth(): AdminAuthValue {
  const context = useContext(AdminAuthContext);
  if (!context) throw new Error('useAdminAuth must be used inside an <AdminAuthProvider>');
  return context;
}
