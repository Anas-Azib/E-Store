import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Stop a production build that cannot work at runtime. Without this the deploy
 * succeeds and the dashboard throws on first paint instead.
 */
function assertRequiredEnv(env: Record<string, string>, mode: string): void {
  if (mode !== 'production') return;
  const missing = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'].filter(
    (name) => !env[name]?.trim(),
  );
  if (missing.length === 0) return;
  throw new Error(
    `\n\nRefusing to build: required environment variable(s) missing — ${missing.join(', ')}.\n\n` +
      'Set them in Vercel -> Project Settings -> Environment Variables, or in apps/admin/.env\n' +
      'The VITE_ prefix is required — it is what exposes them to the browser.\n',
  );
}

export default defineConfig(({ mode }) => {
  assertRequiredEnv(loadEnv(mode, __dirname, 'VITE_'), mode);
  return {
  plugins: [react()],
  server: { port: 5174, strictPort: false },
  preview: { port: 5174 },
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
    optimizeDeps: {
      exclude: ['@estore/ui', '@estore/types', '@estore/utils', '@estore/database'],
    },
  };
});
