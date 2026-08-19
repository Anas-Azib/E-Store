import type {
  Category,
  DigitalProduct,
  Paginated,
  Product,
  ProductImage,
  ProductWithRelations,
} from '@estore/types';

/** PostgREST returns an embedded relation as an object or an array. */
export function toOne<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export function toMany<T>(value: T | T[] | null | undefined): T[] {
  if (Array.isArray(value)) return value;
  return value ? [value] : [];
}

/** NUMERIC columns arrive as strings; normalise once, at the boundary. */
export function num(value: number | string | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export interface RawProductRow extends Omit<Product, 'price'> {
  price: number | string;
  category?: Pick<Category, 'id' | 'name' | 'slug'> | Array<Pick<Category, 'id' | 'name' | 'slug'>> | null;
  images?: ProductImage[] | ProductImage | null;
  digital?: DigitalProduct[] | DigitalProduct | null;
}

export const PRODUCT_SELECT = `
  *,
  category:categories(id, name, slug),
  images:product_images(id, product_id, image_url, alt_text, display_order, is_primary, created_at),
  digital:digital_products(product_id, delivery_type, instructions, created_at, updated_at)
`;

export function mapProduct(row: RawProductRow): ProductWithRelations {
  const { category, images, digital, ...product } = row;
  return {
    ...(product as unknown as Product),
    price: num(row.price),
    category: toOne(category),
    images: toMany(images).sort((a, b) => {
      if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
      return a.display_order - b.display_order;
    }),
    digital: toOne(digital),
  };
}

/** `or()` filters are comma/parenthesis delimited — strip anything that breaks them. */
export function sanitizeTerm(term: string): string {
  return term.replace(/[,()%*\\]/g, ' ').trim().slice(0, 80);
}

export function paginate<T>(
  items: T[],
  page: number,
  pageSize: number,
  total: number,
): Paginated<T> {
  return {
    items,
    page,
    page_size: pageSize,
    total,
    total_pages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export const DEFAULT_PAGE_SIZE = 24;
