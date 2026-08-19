#!/usr/bin/env node
/**
 * Regenerates `supabase/seed.sql` from `scripts/catalog-data.mjs`.
 * The generated file is idempotent — running it twice is safe.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSeedModel } from './lib/seed-model.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const outFile = resolve(here, '..', 'supabase', 'seed.sql');

const q = (value) => {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return `'${String(value).replace(/'/g, "''")}'`;
};

const { categories, products } = buildSeedModel();
const lines = [];

lines.push(`-- ---------------------------------------------------------------------------
-- techPlus demo catalogue
--
-- GENERATED FILE — edit scripts/catalog-data.mjs and run:
--   npm run seed:sql
--
-- Safe to run more than once: every statement upserts or skips duplicates.
-- Run it in the Supabase SQL editor, or with:
--   psql "$DATABASE_URL" -f supabase/seed.sql
-- ---------------------------------------------------------------------------

BEGIN;

-- 1. Categories -------------------------------------------------------------
INSERT INTO public.categories (name, slug, description, image_url, is_active) VALUES`);

lines.push(
  categories
    .map(
      (c) =>
        `  (${q(c.name)}, ${q(c.slug)}, ${q(c.description)}, ${q(c.image_url)}, ${q(c.is_active)})`,
    )
    .join(',\n') +
    `
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  image_url = COALESCE(public.categories.image_url, EXCLUDED.image_url),
  updated_at = now();
`,
);

lines.push(`-- 2. Products ---------------------------------------------------------------`);
for (const product of products) {
  lines.push(`INSERT INTO public.products
  (category_id, name, slug, short_description, description, price, currency,
   product_type, stock_quantity, brand, sku, is_active, is_featured)
VALUES (
  (SELECT id FROM public.categories WHERE slug = ${q(product.category_slug)}),
  ${q(product.name)},
  ${q(product.slug)},
  ${q(product.short_description)},
  ${q(product.description)},
  ${q(product.price)}, ${q(product.currency)}, ${q(product.product_type)},
  ${q(product.stock_quantity)}, ${q(product.brand)}, ${q(product.sku)},
  ${q(product.is_active)}, ${q(product.is_featured)}
)
ON CONFLICT (sku) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_description = EXCLUDED.short_description,
  description = EXCLUDED.description,
  price = EXCLUDED.price,
  product_type = EXCLUDED.product_type,
  stock_quantity = EXCLUDED.stock_quantity,
  brand = EXCLUDED.brand,
  is_featured = EXCLUDED.is_featured,
  updated_at = now();
`);
}

lines.push(`-- 3. Placeholder images -----------------------------------------------------
-- Local SVG placeholders served by the apps themselves, so nothing depends on a
-- remote host. Replace these rows with real uploads from the admin dashboard.`);
for (const product of products) {
  lines.push(`INSERT INTO public.product_images (product_id, image_url, alt_text, display_order, is_primary)
SELECT p.id, ${q(product.image_url)}, ${q(product.name)}, 0, true
FROM public.products p
WHERE p.sku = ${q(product.sku)}
  AND NOT EXISTS (SELECT 1 FROM public.product_images i WHERE i.product_id = p.id);
`);
}

lines.push(`-- 4. Digital product delivery settings ---------------------------------------`);
for (const product of products.filter((item) => item.digital)) {
  lines.push(`INSERT INTO public.digital_products (product_id, delivery_type, instructions)
SELECT p.id, ${q(product.digital.delivery_type)}, ${q(product.digital.instructions)}
FROM public.products p WHERE p.sku = ${q(product.sku)}
ON CONFLICT (product_id) DO UPDATE SET
  delivery_type = EXCLUDED.delivery_type,
  instructions = EXCLUDED.instructions,
  updated_at = now();
`);
}

lines.push(`-- 5. Demo digital codes ------------------------------------------------------
-- Deliberately fake development codes. They are inert and cannot activate
-- anything; replace them with real inventory through the admin dashboard.`);
for (const product of products.filter((item) => item.codes.length > 0)) {
  const values = product.codes.map((code) => `    (${q(code)})`).join(',\n');
  lines.push(`INSERT INTO public.digital_product_keys (product_id, code, status)
SELECT p.id, v.code, 'available'
FROM public.products p
CROSS JOIN (VALUES
${values}
) AS v(code)
WHERE p.sku = ${q(product.sku)}
ON CONFLICT (code) DO NOTHING;
`);
}

lines.push(`-- 6. Keep digital stock equal to the available code count ---------------------
UPDATE public.products p
SET stock_quantity = (
  SELECT count(*) FROM public.digital_product_keys k
  WHERE k.product_id = p.id AND k.status = 'available'
),
updated_at = now()
WHERE p.product_type = 'digital';

COMMIT;

-- Quick verification ---------------------------------------------------------
-- SELECT c.name, count(p.id) AS products
-- FROM public.categories c LEFT JOIN public.products p ON p.category_id = c.id
-- GROUP BY c.name ORDER BY c.name;
`);

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, lines.join('\n'), 'utf8');

const digital = products.filter((item) => item.codes.length > 0);
console.log(`Wrote ${outFile}`);
console.log(
  `  ${categories.length} categories, ${products.length} products, ` +
    `${digital.length} digital products, ${digital.reduce((sum, p) => sum + p.codes.length, 0)} demo codes`,
);
