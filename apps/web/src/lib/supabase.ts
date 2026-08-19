import { createBrowserClient } from '@estore/database';
import { config } from './env';

/**
 * The storefront uses Supabase directly for one thing only: authentication.
 * All data access goes through the Express API, which re-validates every
 * request server-side.
 */
export const supabase = createBrowserClient({
  url: config.supabaseUrl,
  anonKey: config.supabaseAnonKey,
  storageKey: 'techplus.web.auth',
  label: 'techplus-web',
});
