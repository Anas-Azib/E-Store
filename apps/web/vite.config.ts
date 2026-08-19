import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Guard: a Moyasar SECRET key must never sit in the frontend's env directory.
 *
 * Anything Vite inlines is readable by every visitor, and an sk_ key can refund,
 * capture and list every payment on the account. The two keys are named as a
 * pair, so pasting both into `apps/web/.env` is an easy mistake — this turns it
 * into a failed build instead of a silent, permanent credential leak.
 */
function assertNoSecretKeyInFrontendEnv(envDir: string): void {
  for (const file of ['.env', '.env.local', '.env.production', '.env.development']) {
    const path = resolve(envDir, file);
    if (!existsSync(path)) continue;

    const contents = readFileSync(path, 'utf8');
    const offending = contents
      .split('\n')
      .find((line) => /^\s*MOYASAR_SECRET_KEY\s*=\s*\S/.test(line));

    if (offending) {
      throw new Error(
        `\n\nRefusing to build: MOYASAR_SECRET_KEY was found in apps/web/${file}.\n\n` +
          'The secret key must never reach a browser. Remove that line, rotate the key in the\n' +
          'Moyasar dashboard, and set it as a Supabase Edge Function secret instead:\n\n' +
          '  supabase/functions/.env   ->   npm run functions:secrets\n\n' +
          'Only MOYASAR_PUBLISHABLE_KEY (pk_…) belongs in apps/web/.env.\n',
      );
    }
  }
}

/**
 * Fail the build when the app cannot possibly work at runtime.
 *
 * Without this, a deploy with missing variables succeeds and ships a bundle
 * that throws on first paint — the user sees a white screen and a console
 * error, which is a slow and confusing way to learn the platform's environment
 * was not configured. Better to stop here, where the message can name the
 * variables and where to put them.
 */
function assertRequiredEnv(env: Record<string, string>, mode: string): void {
  if (mode !== 'production') return;

  const missing = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'].filter(
    (name) => !env[name]?.trim(),
  );
  if (missing.length === 0) return;

  throw new Error(
    `\n\nRefusing to build: required environment variable(s) missing — ${missing.join(', ')}.\n\n` +
      'Set them where the build runs:\n' +
      '  • Vercel  -> Project Settings -> Environment Variables\n' +
      '  • locally -> apps/web/.env  (copy apps/web/.env.example)\n\n' +
      'The VITE_ prefix is required for these — it is what exposes them to the browser.\n' +
      'Do not copy the names from apps/server/.env; that file belonged to the retired API.\n',
  );
}

export default defineConfig(({ mode }) => {
  const envDir = __dirname;
  assertNoSecretKeyInFrontendEnv(envDir);
  assertRequiredEnv(loadEnv(mode, envDir, 'VITE_'), mode);

  // Not a leak — none of these are exposed to the bundle — but a backend secret
  // in the frontend's build environment means it is sitting somewhere it does
  // not belong, readable by anyone with access to the project. Name it.
  const BACKEND_SECRETS: ReadonlyArray<{ name: string; what: string }> = [
    { name: 'MOYASAR_SECRET_KEY', what: 'a Supabase Edge Function secret' },
    {
      name: 'SUPABASE_SERVICE_ROLE_KEY',
      what: 'a server-only key that bypasses every RLS policy',
    },
  ];

  const strays = BACKEND_SECRETS.filter((secret) => Boolean(process.env[secret.name]));

  if (strays.length > 0) {
    console.warn(
      `\n[techPlus] Backend secret(s) found in this build environment: ${strays
        .map((secret) => secret.name)
        .join(', ')}.\n` +
        '           They are NOT bundled — the storefront never reads them — but they do not\n' +
        '           belong on a frontend project. Remove them from the hosting platform:\n' +
        strays.map((secret) => `             • ${secret.name} is ${secret.what}\n`).join('') +
        '           Only VITE_* variables and MOYASAR_PUBLISHABLE_KEY belong here.\n',
    );
  }

  // Deliberately narrow: this prefix can match MOYASAR_PUBLISHABLE_KEY and
  // nothing else. MOYASAR_SECRET_KEY cannot be picked up even by accident.
  const env = loadEnv(mode, envDir, 'MOYASAR_PUBLISHABLE');

  return {
    plugins: [react()],
    server: { port: 5173, strictPort: false },
    preview: { port: 5173 },
    define: {
      // Exposed by exact name rather than by prefix, so the set of Moyasar
      // variables reaching the bundle is exactly one and is visible here.
      'import.meta.env.MOYASAR_PUBLISHABLE_KEY': JSON.stringify(
        env.MOYASAR_PUBLISHABLE_KEY ?? '',
      ),
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
      target: 'es2022',
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            gsap: ['gsap'],
            supabase: ['@supabase/supabase-js'],
          },
        },
      },
    },
    // Workspace packages ship TypeScript source; Vite compiles them directly.
    optimizeDeps: {
      exclude: ['@estore/ui', '@estore/types', '@estore/utils', '@estore/database'],
    },
  };
});
