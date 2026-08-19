#!/usr/bin/env node
/**
 * Verifies the deployed backend — which is Supabase itself.
 *
 * Runs entirely against the public anon key, exactly as a visitor's browser
 * would, so it proves what an untrusted client can and cannot reach.
 *
 *   npm run verify
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

function loadEnv(file) {
  if (!existsSync(file)) return {};
  const out = {};
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (match) out[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

const env = { ...loadEnv(resolve(here, '..', 'apps', 'web', '.env')), ...process.env };
const URL_BASE = (env.VITE_SUPABASE_URL ?? env.SUPABASE_URL ?? '')
  .replace(/\/+$/, '')
  .replace(/\/rest\/v1$/, '');
const ANON = env.VITE_SUPABASE_ANON_KEY ?? env.SUPABASE_ANON_KEY ?? '';

if (!URL_BASE || !ANON) {
  console.error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (apps/web/.env).');
  process.exit(1);
}

const headers = { apikey: ANON, Authorization: `Bearer ${ANON}` };
let passed = 0;
let failed = 0;

async function check(name, fn) {
  try {
    const detail = await fn();
    passed += 1;
    console.log(`  ok    ${name}${detail ? ` — ${detail}` : ''}`);
  } catch (error) {
    failed += 1;
    console.log(`  FAIL  ${name} — ${error instanceof Error ? error.message : error}`);
  }
}

async function rest(path, init = {}) {
  const response = await fetch(`${URL_BASE}/rest/v1/${path}`, { ...init, headers: { ...headers, ...(init.headers ?? {}) } });
  const text = await response.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { status: response.status, body, headers: response.headers };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

console.log(`\ntechPlus verification against ${URL_BASE}\n`);

console.log('catalogue (public reads)');
await check('categories are readable and seeded', async () => {
  const { body } = await rest('categories?select=id,slug&is_active=eq.true');
  assert(Array.isArray(body), 'not an array');
  assert(body.length >= 13, `expected 13+, got ${body.length}`);
  return `${body.length} categories`;
});

await check('every category has at least 5 active products', async () => {
  const { body: cats } = await rest('categories?select=id,slug');
  const thin = [];
  for (const category of cats) {
    const { headers: h } = await rest(
      `products?select=id&category_id=eq.${category.id}&is_active=eq.true`,
      { headers: { Prefer: 'count=exact', Range: '0-0' } },
    );
    const total = Number((h.get('content-range') ?? '0-0/0').split('/')[1]);
    if (total < 5) thin.push(`${category.slug}=${total}`);
  }
  assert(thin.length === 0, `under-stocked: ${thin.join(', ')}`);
  return 'all categories have 5+';
});

await check('products expose their images and category', async () => {
  const { body } = await rest(
    'products?select=name,price,category:categories(name),images:product_images(image_url)&limit=3',
  );
  assert(body.length === 3, 'expected 3 products');
  assert(body.every((p) => p.category), 'a product is missing its category');
  assert(body.some((p) => p.images?.length), 'no product returned an image');
  return 'joins resolve';
});

await check('digital delivery metadata is public', async () => {
  const { body } = await rest('digital_products?select=product_id,delivery_type&limit=3');
  assert(Array.isArray(body), `unexpected: ${JSON.stringify(body).slice(0, 90)}`);
  assert(body.length > 0, 'no delivery metadata visible — run 0001_rls_policies.sql');
  return `${body.length} rows visible`;
});

console.log('\nrow level security (what a signed-out visitor cannot reach)');
const mustBeEmpty = [
  ['digital_product_keys', 'digital codes'],
  ['orders', 'orders'],
  ['order_items', 'order items'],
  ['payments', 'payments'],
  ['profiles', 'customer profiles'],
  ['addresses', 'addresses'],
  ['cart_items', 'carts'],
  ['admin_actions', 'the audit trail'],
];

for (const [table, label] of mustBeEmpty) {
  await check(`not publicly readable: ${label}`, async () => {
    const { status, body } = await rest(`${table}?select=*&limit=1`);
    const denied = status >= 400;
    const empty = Array.isArray(body) && body.length === 0;
    assert(denied || empty, `LEAK: ${table} returned ${JSON.stringify(body).slice(0, 120)}`);
    return denied ? 'denied' : 'no rows visible';
  });
}

await check('inactive products are hidden from the public', async () => {
  const { body } = await rest('products?select=id&is_active=eq.false&limit=1');
  assert(Array.isArray(body) && body.length === 0, 'a hidden product was visible');
});

console.log('\ndatabase functions');
async function rpc(name, args = {}) {
  const response = await fetch(`${URL_BASE}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

await check('catalog_facets is installed and public', async () => {
  const { status, body } = await rpc('catalog_facets');
  assert(status === 200, `got ${status}: ${JSON.stringify(body).slice(0, 120)}`);
  assert(body?.brands?.length > 0, 'no brands returned');
  return `${body.brands.length} brands, up to ${body.price_range.max} SAR`;
});

await check('create_order refuses an anonymous caller', async () => {
  const { status, body } = await rpc('create_order', { p_payment_method: 'cash' });
  assert(status >= 400, `expected a refusal, got ${status}`);
  const message = JSON.stringify(body);
  assert(
    /sign in|permission|denied|not exist|function/i.test(message),
    `unexpected refusal: ${message.slice(0, 140)}`,
  );
  return 'refused';
});

await check('admin functions refuse an anonymous caller', async () => {
  const { status } = await rpc('admin_delete_product', {
    p_product_id: '00000000-0000-0000-0000-000000000000',
  });
  assert(status >= 400, `expected a refusal, got ${status}`);
  return 'refused';
});

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);
