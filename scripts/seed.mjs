#!/usr/bin/env node
/**
 * Pushes the demo catalogue straight into Supabase over PostgREST.
 *
 * Requires a service-role key, because seeding writes to tables that Row Level
 * Security correctly closes to anonymous callers. If you would rather not put
 * the key on this machine, run `supabase/seed.sql` in the Supabase SQL editor
 * instead — it produces exactly the same result.
 *
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run seed
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSeedModel } from './lib/seed-model.mjs';

const here = dirname(fileURLToPath(import.meta.url));

/**
 * Looks for credentials in a root `.env` (and the retired server's, for anyone
 * upgrading) so the script works without exporting variables by hand. The
 * service-role key is only ever used here, on your machine — it is never part
 * of a build and never reaches a browser.
 */
function loadEnvFile() {
  const candidates = [
    resolve(here, '..', '.env'),
    resolve(here, '..', 'apps', 'server', '.env'),
  ];
  const out = {};
  for (const file of candidates) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
      if (match && out[match[1]] === undefined) {
        out[match[1]] = match[2].replace(/^["']|["']$/g, '');
      }
    }
  }
  return out;
}

const fileEnv = loadEnvFile();
const SUPABASE_URL = (process.env.SUPABASE_URL || fileEnv.SUPABASE_URL || '')
  .replace(/\/+$/, '')
  .replace(/\/rest\/v1$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || fileEnv.SUPABASE_SERVICE_ROLE_KEY || '';

if (!SUPABASE_URL) {
  console.error('SUPABASE_URL is not set. Add it to apps/server/.env or the environment.');
  process.exit(1);
}
if (!SERVICE_KEY) {
  console.error(`
No SUPABASE_SERVICE_ROLE_KEY found.

Seeding writes to tables that Row Level Security protects, so it needs the
service-role key. Two options:

  1. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to a root .env, then re-run
     "npm run seed"
  2. Open the Supabase SQL editor and run the contents of supabase/seed.sql
`);
  process.exit(1);
}

const headers = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  'Content-Type': 'application/json',
};

async function rest(path, { method = 'GET', body, prefer } = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: { ...headers, ...(prefer ? { Prefer: prefer } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${method} ${path} -> ${response.status}: ${text.slice(0, 400)}`);
  }
  return text ? JSON.parse(text) : null;
}

function chunk(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function main() {
  const { categories, products } = buildSeedModel();
  console.log(`Seeding ${SUPABASE_URL}`);

  // 1. Categories -----------------------------------------------------------
  await rest('categories?on_conflict=slug', {
    method: 'POST',
    body: categories,
    prefer: 'resolution=merge-duplicates,return=minimal',
  });
  const categoryRows = await rest('categories?select=id,slug');
  const categoryIds = new Map(categoryRows.map((row) => [row.slug, row.id]));
  console.log(`  categories: ${categoryRows.length}`);

  // 2. Products -------------------------------------------------------------
  const productPayload = products.map((product) => {
    const categoryId = categoryIds.get(product.category_slug);
    if (!categoryId) throw new Error(`Missing category "${product.category_slug}"`);
    return {
      category_id: categoryId,
      name: product.name,
      slug: product.slug,
      short_description: product.short_description,
      description: product.description,
      price: product.price,
      currency: product.currency,
      product_type: product.product_type,
      stock_quantity: product.stock_quantity,
      brand: product.brand,
      sku: product.sku,
      is_active: product.is_active,
      is_featured: product.is_featured,
    };
  });

  for (const batch of chunk(productPayload, 25)) {
    await rest('products?on_conflict=sku', {
      method: 'POST',
      body: batch,
      prefer: 'resolution=merge-duplicates,return=minimal',
    });
  }
  const productRows = await rest('products?select=id,sku');
  const productIds = new Map(productRows.map((row) => [row.sku, row.id]));
  console.log(`  products: ${productRows.length}`);

  // 3. Placeholder images (only where a product has none yet) ---------------
  const existingImages = await rest('product_images?select=product_id');
  const withImages = new Set(existingImages.map((row) => row.product_id));
  const imagePayload = products
    .filter((product) => !withImages.has(productIds.get(product.sku)))
    .map((product) => ({
      product_id: productIds.get(product.sku),
      image_url: product.image_url,
      alt_text: product.name,
      display_order: 0,
      is_primary: true,
    }))
    .filter((row) => row.product_id);

  if (imagePayload.length > 0) {
    for (const batch of chunk(imagePayload, 50)) {
      await rest('product_images', { method: 'POST', body: batch, prefer: 'return=minimal' });
    }
  }
  console.log(`  placeholder images added: ${imagePayload.length}`);

  // 4. Digital delivery settings --------------------------------------------
  const digitalPayload = products
    .filter((product) => product.digital)
    .map((product) => ({
      product_id: productIds.get(product.sku),
      delivery_type: product.digital.delivery_type,
      instructions: product.digital.instructions,
    }))
    .filter((row) => row.product_id);

  if (digitalPayload.length > 0) {
    await rest('digital_products?on_conflict=product_id', {
      method: 'POST',
      body: digitalPayload,
      prefer: 'resolution=merge-duplicates,return=minimal',
    });
  }
  console.log(`  digital products: ${digitalPayload.length}`);

  // 5. Demo codes ------------------------------------------------------------
  const keyPayload = products.flatMap((product) =>
    product.codes.map((code) => ({
      product_id: productIds.get(product.sku),
      code,
      status: 'available',
    })),
  ).filter((row) => row.product_id);

  let added = 0;
  for (const batch of chunk(keyPayload, 100)) {
    const inserted = await rest('digital_product_keys?on_conflict=code', {
      method: 'POST',
      body: batch,
      prefer: 'resolution=ignore-duplicates,return=representation',
    });
    added += Array.isArray(inserted) ? inserted.length : 0;
  }
  console.log(`  demo codes inserted: ${added} (of ${keyPayload.length} submitted)`);

  // 6. Digital stock always mirrors the available code count -----------------
  const allKeys = await rest('digital_product_keys?select=product_id,status&status=eq.available');
  const availableByProduct = new Map();
  for (const row of allKeys) {
    availableByProduct.set(row.product_id, (availableByProduct.get(row.product_id) ?? 0) + 1);
  }
  for (const product of products.filter((item) => item.digital)) {
    const id = productIds.get(product.sku);
    if (!id) continue;
    await rest(`products?id=eq.${id}`, {
      method: 'PATCH',
      body: { stock_quantity: availableByProduct.get(id) ?? 0 },
      prefer: 'return=minimal',
    });
  }

  console.log('\nSeed complete.');
}

main().catch((error) => {
  console.error(`\nSeeding failed: ${error.message}`);
  process.exit(1);
});
