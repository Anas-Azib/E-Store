/**
 * Concatenates supabase/migrations/NNNN_*.sql into apply-all.sql, in order.
 *
 * The bundle exists so a fresh project is one paste into the Supabase SQL
 * editor rather than six. Keeping it generated rather than hand-maintained is
 * the point: an edit to a migration that never reached the bundle would mean
 * new projects and existing ones silently diverge.
 *
 * The header is a constant here rather than something recovered from the
 * previous output. Parsing it back out of the file it just wrote meant one
 * mismatched delimiter appended the whole migration set again on every run,
 * and the file grew without ever looking obviously wrong.
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIR = 'supabase/migrations';
const OUT = join(DIR, 'apply-all.sql');
const RULE = '-- ' + '#'.repeat(75);

const HEADER = `-- ===========================================================================
-- techPlus — complete database setup, in one file
--
-- GENERATED. Do not edit: it is the migrations concatenated in order by
--   npm run db:bundle
-- Edit the numbered files in supabase/migrations/ instead.
--
-- HOW TO USE
--   Supabase dashboard -> SQL Editor -> New query -> paste all of this -> Run.
--   Takes a few seconds. Safe to run more than once.
--
-- WHAT IT BUILDS
--   0000  the 14 tables, constraints, indexes, updated_at triggers, RLS on
--   0001  the RLS policies (authoritative — drops any pre-existing ones first)
--   0002  the SECURITY DEFINER functions (create_order, cancel_order, admin_*)
--   0003  the admin_users recursion fix
--   0005  Moyasar card settlement (service_role only)
--   0006  in-flight 3DS payments are pending, not failed
--
-- AFTERWARDS
--   1. Run supabase/seed.sql for the demo catalogue (optional).
--   2. Make yourself an admin — see docs/BUILD-PROMPT.md section 3.5.
-- ===========================================================================
`;

const files = readdirSync(DIR)
  .filter((f) => /^\d{4}_.*\.sql$/.test(f))
  .sort();

if (files.length === 0) {
  console.error(`No numbered migrations found in ${DIR}`);
  process.exit(1);
}

const body = files
  .map((f) => `\n\n${RULE}\n-- ${f}\n${RULE}\n\n${readFileSync(join(DIR, f), 'utf8').trimEnd()}\n`)
  .join('');

writeFileSync(OUT, HEADER + body);
console.log(`apply-all.sql <- ${files.join(', ')}`);
