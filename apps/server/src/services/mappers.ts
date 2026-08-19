import type {
  Category,
  DigitalProduct,
  Product,
  ProductImage,
  ProductWithRelations,
} from '@estore/types';

/**
 * PostgREST returns an embedded relation either as an object (detected 1-1) or
 * as an array (1-many). Normalising here keeps every call site simple.
 */
export function toOne<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export function toMany<T>(value: T | T[] | null | undefined): T[] {
  if (Array.isArray(value)) return value;
  return value ? [value] : [];
}

export interface RawProductRow extends Product {
  category?: Pick<Category, 'id' | 'name' | 'slug'> | Array<Pick<Category, 'id' | 'name' | 'slug'>> | null;
  images?: ProductImage[] | ProductImage | null;
  digital?: DigitalProduct[] | DigitalProduct | null;
}

export function mapProduct(row: RawProductRow): ProductWithRelations {
  const { category, images, digital, ...product } = row;
  return {
    ...product,
    price: Number(product.price),
    category: toOne(category),
    images: toMany(images).sort((a, b) => {
      if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
      return a.display_order - b.display_order;
    }),
    digital: toOne(digital),
  };
}

export const PRODUCT_SELECT = `
  *,
  category:categories(id, name, slug),
  images:product_images(id, product_id, image_url, alt_text, display_order, is_primary, created_at),
  digital:digital_products(product_id, delivery_type, instructions, created_at, updated_at)
`;

/** Numeric columns arrive as strings from PostgREST when they are NUMERIC. */
export function num(value: number | string | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
