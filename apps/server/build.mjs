import { build } from 'esbuild';

/**
 * Bundles the API into a single ESM file. Workspace packages are bundled in;
 * runtime npm dependencies stay external and are installed on the host.
 */
await build({
  entryPoints: ['src/server.ts'],
  outfile: 'dist/server.js',
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  sourcemap: true,
  minify: false,
  logLevel: 'info',
  banner: {
    js: "import { createRequire as __estoreCreateRequire } from 'module'; const require = __estoreCreateRequire(import.meta.url);",
  },
  external: ['express', 'cors', 'zod', '@supabase/supabase-js'],
});
