import type {
  CatalogFacets,
  Category,
  Paginated,
  ProductFilters,
  ProductWithRelations,
} from '@estore/types';
import { AppError } from '@estore/utils';
import type { TypedSupabaseClient } from '../client';
import { toAppError, unwrap, unwrapList } from './errors';
import {
  DEFAULT_PAGE_SIZE,
  PRODUCT_SELECT,
  mapProduct,
  paginate,
  sanitizeTerm,
  type RawProductRow,
} from './shared';

/**
 * Catalogue reads run straight against PostgREST under Row Level Security:
 * inactive products are invisible to customers because the policy says so, not
 * because a query remembered to filter them.
 */

let categoryCache: { at: number; items: Category[] } | null = null;
const CATEGORY_TTL_MS = 60_000;

export async function listCategories(
  db: TypedSupabaseClient,
  options: { includeInactive?: boolean; fresh?: boolean } = {},
): Promise<Category[]> {
  if (!options.includeInactive && !options.fresh && categoryCache) {
    if (Date.now() - categoryCache.at < CATEGORY_TTL_MS) return categoryCache.items;
  }

  let query = db.from('categories').select('*').order('name', { ascending: true });
  if (!options.includeInactive) query = query.eq('is_active', true);

  const items = unwrapList(await query, 'listCategories');
  if (!options.includeInactive) categoryCache = { at: Date.now(), items };
  return items;
}

export function invalidateCategoryCache(): void {
  categoryCache = null;
}

async function resolveCategoryIds(
  db: TypedSupabaseClient,
  selectors: string[],
): Promise<string[]> {
  if (selectors.length === 0) return [];
  const categories = await listCategories(db, { includeInactive: true });
  const bySlug = new Map(categories.map((category) => [category.slug, category.id]));
  const known = new Set(categories.map((category) => category.id));

  return [
    ...new Set(
      selectors
        .map((value) => bySlug.get(value) ?? (known.has(value) ? value : null))
        .filter((value): value is string => Boolean(value)),
    ),
  ];
}

export interface ProductQueryOptions {
  /** Administrators pass this to see hidden products too. */
  includeInactive?: boolean;
  status?: 'active' | 'inactive';
  signal?: AbortSignal;
}

export async function listProducts(
  db: TypedSupabaseClient,
  filters: ProductFilters = {},
  options: ProductQueryOptions = {},
): Promise<Paginated<ProductWithRelations>> {
  const page = filters.page ?? 1;
  const pageSize = filters.page_size ?? DEFAULT_PAGE_SIZE;
  const from = (page - 1) * pageSize;

  let query = db.from('products').select(PRODUCT_SELECT, { count: 'exact' });

  // Customers never see hidden products; RLS enforces it, this keeps the count
  // honest for administrators who *can* see both.
  if (!options.includeInactive) query = query.eq('is_active', true);
  if (options.status === 'active') query = query.eq('is_active', true);
  if (options.status === 'inactive') query = query.eq('is_active', false);

  const selectors = [
    ...(filters.category ? [filters.category] : []),
    ...(filters.categories ?? []),
  ];
  if (selectors.length > 0) {
    const ids = await resolveCategoryIds(db, selectors);
    if (ids.length === 0) return paginate<ProductWithRelations>([], page, pageSize, 0);
    query = query.in('category_id', ids);
  }

  if (filters.q) {
    const term = sanitizeTerm(filters.q);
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

  if (options.signal) query = query.abortSignal(options.signal);

  const { data, error, count } = await query.range(from, from + pageSize - 1);
  if (error) throw toAppError(error, 'listProducts');

  return paginate(
    (data ?? []).map((row) => mapProduct(row as unknown as RawProductRow)),
    page,
    pageSize,
    count ?? 0,
  );
}

export async function getProductBySlug(
  db: TypedSupabaseClient,
  slug: string,
  options: { signal?: AbortSignal } = {},
): Promise<ProductWithRelations> {
  let query = db.from('products').select(PRODUCT_SELECT).eq('slug', slug);
  if (options.signal) query = query.abortSignal(options.signal);

  const { data, error } = await query.maybeSingle();
  if (error) throw toAppError(error, 'getProductBySlug');
  if (!data) throw AppError.notFound('We could not find that product.');
  return mapProduct(data as unknown as RawProductRow);
}

export async function getProductById(
  db: TypedSupabaseClient,
  id: string,
): Promise<ProductWithRelations> {
  const { data, error } = await db.from('products').select(PRODUCT_SELECT).eq('id', id).maybeSingle();
  if (error) throw toAppError(error, 'getProductById');
  if (!data) throw AppError.notFound('We could not find that product.');
  return mapProduct(data as unknown as RawProductRow);
}

export async function getFeaturedProducts(
  db: TypedSupabaseClient,
  limit = 8,
): Promise<ProductWithRelations[]> {
  const { data, error } = await db
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('is_active', true)
    .eq('is_featured', true)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw toAppError(error, 'getFeaturedProducts');
  return (data ?? []).map((row) => mapProduct(row as unknown as RawProductRow));
}

export async function getRelatedProducts(
  db: TypedSupabaseClient,
  productId: string,
  categoryId: string,
  limit = 4,
): Promise<ProductWithRelations[]> {
  const { data, error } = await db
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('is_active', true)
    .eq('category_id', categoryId)
    .neq('id', productId)
    .limit(limit);

  if (error) throw toAppError(error, 'getRelatedProducts');
  return (data ?? []).map((row) => mapProduct(row as unknown as RawProductRow));
}

/** Computed by the database rather than by reducing thousands of rows here. */
export async function getFacets(db: TypedSupabaseClient): Promise<CatalogFacets> {
  const { data, error } = await db.rpc('catalog_facets');
  if (error) throw toAppError(error, 'catalogFacets');

  const payload = (data ?? {}) as Partial<CatalogFacets>;
  return {
    brands: payload.brands ?? [],
    price_range: payload.price_range ?? { min: 0, max: 0 },
  };
}

export async function getCategoryBySlug(
  db: TypedSupabaseClient,
  slug: string,
): Promise<Category> {
  return unwrap(
    await db.from('categories').select('*').eq('slug', slug).maybeSingle(),
    'getCategoryBySlug',
  );
}
