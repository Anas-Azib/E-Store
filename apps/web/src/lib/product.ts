import type { ProductWithRelations } from '@estore/types';

export type StockState = 'in_stock' | 'low_stock' | 'out_of_stock';

export const LOW_STOCK_THRESHOLD = 5;

export function stockState(product: ProductWithRelations): StockState {
  if (product.stock_quantity <= 0) return 'out_of_stock';
  if (product.stock_quantity <= LOW_STOCK_THRESHOLD) return 'low_stock';
  return 'in_stock';
}

export function stockLabel(product: ProductWithRelations): string {
  switch (stockState(product)) {
    case 'out_of_stock':
      return product.product_type === 'digital' ? 'No codes left' : 'Out of stock';
    case 'low_stock':
      return product.product_type === 'digital'
        ? `${product.stock_quantity} code${product.stock_quantity === 1 ? '' : 's'} left`
        : `Only ${product.stock_quantity} left`;
    default:
      return 'In stock';
  }
}

/**
 * Resolves the image to show. Products seeded without a real photo point at a
 * local labelled placeholder; if a product has no image row at all, the caller
 * falls back to the `<PlaceholderImage>` component.
 */
export function primaryImage(product: ProductWithRelations): { url: string | null; alt: string } {
  const image = product.images.find((item) => item.is_primary) ?? product.images[0];
  return {
    url: image?.image_url ?? null,
    alt: image?.alt_text ?? product.name,
  };
}

export function productHref(product: Pick<ProductWithRelations, 'slug'>): string {
  return `/product/${product.slug}`;
}

export function categoryPlaceholder(product: ProductWithRelations): string {
  return product.category ? `/placeholders/${product.category.slug}.svg` : '/placeholders/generic.svg';
}
