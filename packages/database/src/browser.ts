import { createSupabaseClient, type TypedSupabaseClient } from './client';

let cached: TypedSupabaseClient | null = null;

export interface BrowserClientOptions {
  url: string;
  anonKey: string;
  /** Distinct storage keys keep the storefront and admin sessions independent. */
  storageKey?: string;
  label?: string;
}

/**
 * Browser-side client. Uses the **anon** key only and always operates under Row
 * Level Security. A service-role key must never reach this code path.
 */
export function createBrowserClient(options: BrowserClientOptions): TypedSupabaseClient {
  if (cached) return cached;

  if (options.anonKey.includes('service_role')) {
    throw new Error('Refusing to start: a service-role key was supplied to the browser client.');
  }

  cached = createSupabaseClient(
    { url: options.url, key: options.anonKey },
    {
      label: options.label ?? 'estore-web',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: options.storageKey ?? 'estore.auth',
    },
  );
  return cached;
}

/** Test/HMR escape hatch — drops the memoised instance. */
export function resetBrowserClient(): void {
  cached = null;
}
