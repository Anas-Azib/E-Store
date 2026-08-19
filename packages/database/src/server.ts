import { createSupabaseClient, type TypedSupabaseClient } from './client';

export interface ServerClientOptions {
  url: string;
  serviceRoleKey?: string | undefined;
  anonKey: string;
}

/**
 * Privileged client used **only** on the Express server for operations that
 * must bypass RLS (checkout, digital key allocation, admin writes).
 *
 * Falls back to the anon key when no service-role key is configured so the API
 * still boots for read-only work; privileged routes then fail loudly instead of
 * silently doing the wrong thing.
 */
export function createServiceClient(options: ServerClientOptions): TypedSupabaseClient {
  const key = options.serviceRoleKey?.trim() || options.anonKey;
  return createSupabaseClient(
    { url: options.url, key },
    { label: 'estore-server-service', persistSession: false, autoRefreshToken: false },
  );
}

/** Anon client used to verify user JWTs and to run RLS-respecting reads. */
export function createAnonClient(options: { url: string; anonKey: string }): TypedSupabaseClient {
  return createSupabaseClient(
    { url: options.url, key: options.anonKey },
    { label: 'estore-server-anon', persistSession: false, autoRefreshToken: false },
  );
}

/**
 * Builds a per-request client that carries the caller's access token, so
 * queries execute under that user's RLS policies.
 */
export function createUserScopedClient(options: {
  url: string;
  anonKey: string;
  accessToken: string;
}): TypedSupabaseClient {
  return createSupabaseClient(
    { url: options.url, key: options.anonKey },
    {
      label: 'estore-server-user',
      persistSession: false,
      autoRefreshToken: false,
      accessToken: options.accessToken,
    },
  );
}
