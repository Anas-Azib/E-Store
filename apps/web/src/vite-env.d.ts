/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  readonly VITE_SITE_NAME?: string;
  readonly VITE_SUPPORT_EMAIL?: string;
  /**
   * Moyasar publishable key. Unprefixed by project convention, so it is exposed
   * explicitly through `define` in vite.config.ts rather than by Vite's default
   * VITE_ prefix rule. The secret key is deliberately absent from this list.
   */
  readonly MOYASAR_PUBLISHABLE_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
