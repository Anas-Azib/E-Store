/**
 * Browser configuration. Everything here ends up in the bundle, so only public
 * values belong in it — the Supabase anon key is safe because Row Level
 * Security governs what it can reach; a service-role key never is.
 */

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `${name} is not set. Copy apps/web/.env.example to apps/web/.env and fill it in.`,
    );
  }
  return value;
}

export const config = {
  supabaseUrl: required('VITE_SUPABASE_URL', import.meta.env.VITE_SUPABASE_URL),
  supabaseAnonKey: required('VITE_SUPABASE_ANON_KEY', import.meta.env.VITE_SUPABASE_ANON_KEY),
  siteName: import.meta.env.VITE_SITE_NAME ?? 'techPlus',
  /** Where the contact form addresses its message. */
  supportEmail: import.meta.env.VITE_SUPPORT_EMAIL ?? 'support@techplus.example',

  /**
   * Moyasar's *publishable* key. Safe in the bundle by design — it can only
   * create payments, never read or refund them. The secret key lives in a
   * Supabase Edge Function and never appears in this app.
   *
   * Unprefixed by project convention; `vite.config.ts` exposes this one name
   * explicitly, and refuses to build if MOYASAR_SECRET_KEY is in the same file.
   */
  moyasarPublishableKey: import.meta.env.MOYASAR_PUBLISHABLE_KEY?.trim() ?? '',

  isDev: import.meta.env.DEV,
} as const;

/** Card payment is offered only when a publishable key is present. */
export const isCardPaymentConfigured = (): boolean =>
  config.moyasarPublishableKey.startsWith('pk_');

/** True when the configured key is a sandbox key — surfaced in the UI. */
export const isCardPaymentTestMode = (): boolean =>
  config.moyasarPublishableKey.startsWith('pk_test_');

if (config.supabaseAnonKey.includes('service_role')) {
  throw new Error('A service-role key was found in the browser environment. Remove it immediately.');
}

// A secret key in a browser bundle is readable by anyone who opens devtools and
// can refund, capture and list every payment on the account. Refuse to run.
if (config.moyasarPublishableKey.startsWith('sk_')) {
  throw new Error(
    'A Moyasar SECRET key is set in MOYASAR_PUBLISHABLE_KEY. Remove it immediately and rotate it — ' +
      'only the pk_ publishable key belongs in the browser.',
  );
}
