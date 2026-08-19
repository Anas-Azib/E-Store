import { createAnonClient, createServiceClient, createUserScopedClient } from '@estore/database';
import type { TypedSupabaseClient } from '@estore/database';
import { AppError } from '@estore/utils';
import { env } from './env';

/** RLS-respecting client used for public catalog reads and JWT verification. */
export const anonClient: TypedSupabaseClient = createAnonClient({
  url: env.supabase.url,
  anonKey: env.supabase.anonKey,
});

const privilegedClient: TypedSupabaseClient = createServiceClient({
  url: env.supabase.url,
  anonKey: env.supabase.anonKey,
  serviceRoleKey: env.supabase.serviceRoleKey,
});

/**
 * Client that bypasses RLS. Only for operations that genuinely require it:
 * checkout, stock movement, digital-key allocation and admin writes.
 * Throws — rather than silently under-performing — when no service-role key
 * is configured, so a misconfigured deployment fails loudly.
 */
export function serviceClient(): TypedSupabaseClient {
  if (!env.supabase.hasServiceRole) {
    throw new AppError(
      'SERVICE_UNAVAILABLE',
      'This operation needs a privileged database connection that is not configured on the server.',
      503,
      { context: { hint: 'Set SUPABASE_SERVICE_ROLE_KEY on the API service.' } },
    );
  }
  return privilegedClient;
}

/** Per-request client that executes under the caller's own RLS policies. */
export function userClient(accessToken: string): TypedSupabaseClient {
  return createUserScopedClient({
    url: env.supabase.url,
    anonKey: env.supabase.anonKey,
    accessToken,
  });
}
