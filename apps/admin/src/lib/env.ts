/**
 * Browser configuration. Everything here ends up in the bundle, so only public
 * values belong in it — the Supabase anon key is safe because Row Level
 * Security governs what it can reach; a service-role key never is.
 */

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `${name} is not set. Copy apps/admin/.env.example to apps/admin/.env and fill it in.`,
    );
  }
  return value;
}

export const config = {
  supabaseUrl: required('VITE_SUPABASE_URL', import.meta.env.VITE_SUPABASE_URL),
  supabaseAnonKey: required('VITE_SUPABASE_ANON_KEY', import.meta.env.VITE_SUPABASE_ANON_KEY),
  siteName: import.meta.env.VITE_SITE_NAME ?? 'techPlus Admin',
  isDev: import.meta.env.DEV,
} as const;

if (config.supabaseAnonKey.includes('service_role')) {
  throw new Error('A service-role key was found in the browser environment. Remove it immediately.');
}
