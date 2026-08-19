import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@estore/types';

/** Every client in the monorepo is typed against the same schema. */
export type TypedSupabaseClient = SupabaseClient<Database, 'public'>;

export interface SupabaseCredentials {
  url: string;
  key: string;
}

function assertCredentials({ url, key }: SupabaseCredentials, label: string): void {
  if (!url || !key) {
    throw new Error(
      `[${label}] Missing Supabase credentials. Set the required environment variables — see .env.example.`,
    );
  }
  if (!/^https?:\/\//.test(url)) {
    throw new Error(`[${label}] SUPABASE_URL must be an absolute URL, received: ${url}`);
  }
}

/**
 * Supabase's JS client expects the project root (`https://ref.supabase.co`),
 * not the REST endpoint. Accept either and normalise, so a pasted
 * `.../rest/v1/` URL does not silently produce 404s.
 */
export function normalizeSupabaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
}

export function createSupabaseClient(
  credentials: SupabaseCredentials,
  options: {
    label?: string;
    persistSession?: boolean;
    autoRefreshToken?: boolean;
    detectSessionInUrl?: boolean;
    storageKey?: string;
    accessToken?: string;
  } = {},
): TypedSupabaseClient {
  const label = options.label ?? 'supabase';
  const url = normalizeSupabaseUrl(credentials.url);
  assertCredentials({ url, key: credentials.key }, label);

  return createClient<Database, 'public'>(url, credentials.key, {
    auth: {
      persistSession: options.persistSession ?? false,
      autoRefreshToken: options.autoRefreshToken ?? false,
      detectSessionInUrl: options.detectSessionInUrl ?? false,
      ...(options.storageKey ? { storageKey: options.storageKey } : {}),
    },
    global: {
      headers: {
        'x-application-name': label,
        ...(options.accessToken ? { Authorization: `Bearer ${options.accessToken}` } : {}),
      },
    },
  });
}
