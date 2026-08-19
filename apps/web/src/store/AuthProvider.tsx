import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { AdminRole, Profile, SignInInput, SignUpInput, UserSettings } from '@estore/types';
import { getErrorMessage } from '@estore/utils';
import { supabase } from '../lib/supabase';
import { accountService } from '../services';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  settings: UserSettings | null;
  adminRole: AdminRole | null;
  /** True until the initial session lookup finishes — gates protected routes. */
  initializing: boolean;
  profileError: string | null;
  signIn: (input: SignInInput) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  refreshAccount: () => Promise<void>;
  setProfile: (profile: Profile) => void;
  setSettings: (settings: UserSettings) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const loadedForUser = useRef<string | null>(null);

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data.session);
      })
      .finally(() => {
        if (active) setInitializing(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        loadedForUser.current = null;
        setProfile(null);
        setSettings(null);
        setAdminRole(null);
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const loadAccount = useCallback(async () => {
    if (!session?.user) return;
    try {
      const payload = await accountService.me();
      setProfile(payload.profile);
      setSettings(payload.settings);
      setAdminRole(payload.admin_role);
      setProfileError(null);
      loadedForUser.current = session.user.id;
    } catch (error) {
      setProfileError(getErrorMessage(error, 'We could not load your account details.'));
    }
  }, [session?.user]);

  useEffect(() => {
    if (!session?.user) return;
    if (loadedForUser.current === session.user.id) return;
    void loadAccount();
  }, [session?.user, loadAccount]);

  const signIn = useCallback(async (input: SignInInput) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: input.email,
      password: input.password,
    });
    if (error) throw new Error(mapAuthError(error.message));
  }, []);

  const signUp = useCallback(async (input: SignUpInput) => {
    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: {
          full_name: input.full_name,
          ...(input.phone ? { phone: input.phone } : {}),
        },
      },
    });
    if (error) throw new Error(mapAuthError(error.message));

    // Supabase returns a session immediately only when email confirmation is off.
    return { needsEmailConfirmation: !data.session };
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    loadedForUser.current = null;
    setProfile(null);
    setSettings(null);
    setAdminRole(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      profile,
      settings,
      adminRole,
      initializing,
      profileError,
      signIn,
      signUp,
      signOut,
      refreshAccount: loadAccount,
      setProfile,
      setSettings,
    }),
    [session, profile, settings, adminRole, initializing, profileError, signIn, signUp, signOut, loadAccount],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Supabase's raw auth errors are terse — translate the common ones. */
function mapAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'That email and password combination did not match an account.';
  }
  if (lower.includes('already registered') || lower.includes('already been registered')) {
    return 'An account with that email already exists. Try signing in instead.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please confirm your email address before signing in.';
  }
  if (lower.includes('rate limit') || lower.includes('too many')) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  if (lower.includes('password')) return message;
  return message || 'Authentication failed. Please try again.';
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside an <AuthProvider>');
  return context;
}
