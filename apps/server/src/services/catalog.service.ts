import type {
  CatalogFacets,
  Category,
  Paginated,
  ProductQueryInput,
  ProductWithRelations,
} from '@estore/types';
import { AppError } from '@estore/utils';
import { anonClient, serviceClient } from '../config/supabase';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { PRODUCT_SELECT, mapProduct, type RawProductRow } from './mappers';
import { throwSupabaseError } from '../utils/supabaseError';

/**
 * `digital_products` is closed to the anon role by Row Level Security, so the
 * embedded join above comes back empty for public catalogue reads. The rows
 * hold nothing sensitive — a delivery type and redemption instructions — so we
 * fetch them with the privileged client and attach them here.
 *
 * The codes themselves live in `digital_product_keys`, which stays sealed and
 * is never read on this path.
 *
 * If you would rather serve this from the embed, add a public SELECT policy on
 * `digital_products` (see supabase/policies.sql) and this becomes a no-op.
 */
async function attachDigitalMeta(products: ProductWithRelations[]): Promise<ProductWithRelations[]> {
  const missing = products.filter((product) => product.product_type === 'digital' && !product.digital);
  if (missing.length === 0 || !env.supabase.hasServiceRole) return products;

  try {
    const { data, error } = await serviceClient()
      .from('digital_products')
      .select('product_id, delivery_type, instructions, created_at, updated_at')
      .in(
        'product_id',
        missing.map((product) => product.id),
      );
    if (error) throw new Error(error.message);

    const byProduct = new Map((data ?? []).map((row) => [row.product_id, row]));
    for (const product of missing) {
      product.digital = byProduct.get(product.id) ?? null;
    }
  } catch (error) {
    // Delivery metadata is presentational — never fail a catalogue read for it.
    logger.warn('catalog: could not attach digital delivery metadata', {
      message: error instanceof Error ? error.message : String(error),
    });
  }

  return products;
}

/** `or()` filters are comma/parenthesis delimited — strip anything that breaks them. */
function sanitizeSearchTerm(term: string): string {
  return term.replace(/[,()%*\\]/g, ' ').trim().slice(0, 80);
}

let categoryCache: { at: number; items: Category[] } | null = null;
const CATEGORY_TTL_MS = 60_000;

export async function listCategories(options: { includeInactive?: boolean } = {}): Promise<Category[]> {
  if (!options.includeInactive && categoryCache && Date.now() - categoryCache.at < CATEGORY_TTL_MS) {
    return categoryCache.items;
  }

  let query = anonClient.from('categories').select('*').order('name', { ascending: true });
  if (!options.includeInactive) query = query.eq('is_active', true);

  const { data, error } = await query;
  if (error) throwSupabaseError(error, { operation: 'listCategories' });

  const items = data ?? [];
  if (!options.includeInactive) categoryCache = { at: Date.now(), items };
  return items;
}

export function invalidateCategoryCache(): void {
  categoryCache = null;
}

async function resolveCategoryIds(slugsOrIds: string[]): Promise<string[]> {
  if (slugsOrIds.length === 0) return [];
  const categories = await listCategories({ includeInactive: true });
  const bySlug = new Map(categories.map((category) => [category.slug, category.id]));
  const known = new Set(categories.map((category) => category.id));

  const ids = slugsOrIds
    .map((value) => bySlug.get(value) ?? (known.has(value) ? value : null))
    .filter((value): value is string => Boolean(value));

  return [...new Set(ids)];
}

export async function listProducts(
  filters: Partial<ProductQueryInput>,
  options: { includeInactive?: boolean } = {},
): Promise<Paginated<ProductWithRelations>> {
  const page = filters.page ?? 1;
  const pageSize = filters.page_size ?? 24;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = anonClient.from('products').select(PRODUCT_SELECT, { count: 'exact' });

  if (!options.includeInactive) query = query.eq('is_active', true);

  const categorySelectors = [
    ...(filters.category ? [filters.category] : []),
    ...(filters.categories ?? []),
  ];
  if (categorySelectors.length > 0) {
    const ids = await resolveCategoryIds(categorySelectors);
    if (ids.length === 0) {
      return { items: [], page, page_size: pageSize, total: 0, total_pages: 0 };
    }
    query = query.in('category_id', ids);
  }

  if (filters.q) {
    const term = sanitizeSearchTerm(filters.q);
    if (term) {
      const pattern = `%${term}%`;
      query = query.or(
        [
          `name.ilike.${pattern}`,
          `brand.ilike.${pattern}`,
          `sku.ilike.${pattern}`,
          `short_description.ilike.${pattern}`,
          `description.ilike.${pattern}`,
        ].join(','),
      );
    }
  }

  const brands = [...(filters.brand ? [filters.brand] : []), ...(filters.brands ?? [])];
  if (brands.length === 1) query = query.eq('brand', brands[0]!);
  else if (brands.length > 1) query = query.in('brand', brands);

  if (filters.type) query = query.eq('product_type', filters.type);
  if (filters.min_price !== undefined) query = query.gte('price', filters.min_price);
  if (filters.max_price !== undefined) query = query.lte('price', filters.max_price);
  if (filters.in_stock === true) query = query.gt('stock_quantity', 0);
  if (filters.in_stock === false) query = query.eq('stock_quantity', 0);
  if (filters.featured !== undefined) query = query.eq('is_featured', filters.featured);

  switch (filters.sort) {
    case 'price_asc':
      query = query.order('price', { ascending: true });
      break;
    case 'price_desc':
      query = query.order('price', { ascending: false });
      break;
    case 'name_asc':
      query = query.order('name', { ascending: true });
      break;
    case 'name_desc':
      query = query.order('name', { ascending: false });
      break;
    default:
      query = query.order('is_featured', { ascending: false }).order('created_at', { ascending: false });
  }

  const { data, error, count } = await query.range(from, to);
  if (error) throwSupabaseError(error, { operation: 'listProducts' });

  const total = count ?? 0;
  return {
    items: await attachDigitalMeta((data ?? []).map((row) => mapProduct(row as unknown as RawProductRow))),
    page,
    page_size: pageSize,
    total,
    total_pages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getProductBySlug(slug: string): Promise<ProductWithRelations> {
  const { data, error } = await anonClient
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();

  if (error) throwSupabaseError(error, { operation: 'getProductBySlug' });
  if (!data) throw AppError.notFound('We could not find that product.');
  const [product] = await attachDigitalMeta([mapProduct(data as unknown as RawProductRow)]);
  return product!;
}

export async function getFeaturedProducts(limit = 8): Promise<ProductWithRelations[]> {
  const { data, error } = await anonClient
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('is_active', true)
    .eq('is_featured', true)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throwSupabaseError(error, { operation: 'getFeaturedProducts' });
  return attachDigitalMeta((data ?? []).map((row) => mapProduct(row as unknown as RawProductRow)));
}

export async function getRelatedProducts(
  productId: string,
  categoryId: string,
  limit = 4,
): Promise<ProductWithRelations[]> {
  const { data, error } = await anonClient
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('is_active', true)
    .eq('category_id', categoryId)
    .neq('id', productId)
    .limit(limit);

  if (error) throwSupabaseError(error, { operation: 'getRelatedProducts' });
  return attachDigitalMeta((data ?? []).map((row) => mapProduct(row as unknown as RawProductRow)));
}

/** Brand list and price bounds used to build the Explore filter rail. */
export async function getFacets(): Promise<CatalogFacets> {
  const { data, error } = await anonClient
    .from('products')
    .select('brand, price')
    .eq('is_active', true)
    .limit(2000);

  if (error) throwSupabaseError(error, { operation: 'getFacets' });

  const brands = new Set<string>();
  let min = Number.POSITIVE_INFINITY;
  let max = 0;

  for (const row of data ?? []) {
    if (row.brand) brands.add(row.brand);
    const price = Number(row.price);
    if (Number.isFinite(price)) {
      if (price < min) min = price;
      if (price > max) max = price;
    }
  }

  return {
    brands: [...brands].sort((a, b) => a.localeCompare(b)),
    price_range: {
      min: Number.isFinite(min) ? Math.floor(min) : 0,
      max: max > 0 ? Math.ceil(max) : 0,
    },
  };
}
