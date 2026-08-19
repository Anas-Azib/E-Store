import { CATEGORIES, PRODUCTS, assertCoverage } from '../catalog-data.mjs';

export function slugify(input) {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

/** Obvious development codes — never anything resembling a real activation key. */
export function keyCodes(product) {
  const total = product.keyCount ?? 8;
  return Array.from(
    { length: total },
    (_, index) => `${product.keyPrefix}-${String(index + 1).padStart(4, '0')}-TEST`,
  );
}

/** Expands the compact catalogue into fully-formed database rows. */
export function buildSeedModel() {
  assertCoverage();

  const categories = CATEGORIES.map((category) => ({
    name: category.name,
    slug: category.slug,
    description: category.description,
    image_url: `/placeholders/${category.slug}.svg`,
    is_active: true,
  }));

  const products = PRODUCTS.map((product) => {
    const isDigital = product.type === 'digital';
    const codes = isDigital ? keyCodes(product) : [];
    return {
      category_slug: product.category,
      name: product.name,
      slug: slugify(product.name),
      short_description: product.short,
      description: product.description,
      price: product.price,
      currency: 'SAR',
      product_type: product.type,
      // Digital stock always equals the number of available codes.
      stock_quantity: isDigital ? codes.length : product.stock,
      brand: product.brand,
      sku: product.sku,
      is_active: true,
      is_featured: Boolean(product.featured),
      image_url: `/placeholders/${product.category}.svg`,
      digital: isDigital
        ? { delivery_type: product.delivery, instructions: product.instructions ?? null }
        : null,
      codes,
    };
  });

  return { categories, products };
}
