import { createBrowserClient } from '@estore/database';
import { config } from './env';

/**
 * Authentication only, with a storage key distinct from the storefront so an
 * admin session and a customer session can coexist in one browser.
 *
 * This client carries the anon key. Administrator authority is decided by the
 * `admin_users` table and enforced by the API on every request.
 */
export const supabase = createBrowserClient({
  url: config.supabaseUrl,
  anonKey: config.supabaseAnonKey,
  storageKey: 'techplus.admin.auth',
  label: 'techplus-admin',
});
