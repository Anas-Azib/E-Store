import type { CartLine, CartLineIssue, CartSummary, ProductWithRelations } from '@estore/types';
import { DEFAULT_CURRENCY, MAX_CART_QUANTITY } from '@estore/types';
import { AppError, computeTotals, indexBy, round2 } from '@estore/utils';
import type { TypedSupabaseClient } from '../client';
import { toAppError, unwrapList } from './errors';
import { PRODUCT_SELECT, mapProduct, type RawProductRow } from './shared';

/**
 * The cart lives in `cart_items`, protected by an owner-only RLS policy, so a
 * signed-in user can safely read and write it directly. Quantities are still
 * re-validated against live stock at checkout, inside the database.
 */

function evaluateLine(product: ProductWithRelations, quantity: number): CartLineIssue | null {
  if (!product.is_active) {
    return { type: 'unavailable', message: 'This product is no longer available.' };
  }
  if (product.stock_quantity <= 0) {
    return { type: 'insufficient_stock', message: 'Out of stock.', available: 0 };
  }
  if (quantity > product.stock_quantity) {
    return {
      type: 'insufficient_stock',
      message: `Only ${product.stock_quantity} left in stock.`,
      available: product.stock_quantity,
    };
  }
  return null;
}

function summarise(lines: CartLine[]): CartSummary {
  const totals = computeTotals(
    lines.map((line) => ({
      price: line.product.price,
      quantity: line.quantity,
      product_type: line.product.product_type,
    })),
  );

  return {
    items: lines,
    totals: {
      subtotal: totals.subtotal,
      delivery_fee: totals.delivery_fee,
      total: totals.total,
      currency: lines[0]?.product.currency ?? DEFAULT_CURRENCY,
      item_count: totals.item_count,
      product_type: totals.product_type,
      has_physical: totals.has_physical,
      has_digital: totals.has_digital,
    },
    has_blocking_issues: lines.some((line) => line.issue !== null),
  };
}

export const EMPTY_CART: CartSummary = {
  items: [],
  totals: {
    subtotal: 0,
    delivery_fee: 0,
    total: 0,
    currency: DEFAULT_CURRENCY,
    item_count: 0,
    product_type: null,
    has_physical: false,
    has_digital: false,
  },
  has_blocking_issues: false,
};

export async function getCart(db: TypedSupabaseClient, userId: string): Promise<CartSummary> {
  const rows = unwrapList(
    await db
      .from('cart_items')
      .select('id, product_id, quantity, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    'getCart',
  );

  if (rows.length === 0) return EMPTY_CART;

  const { data, error } = await db
    .from('products')
    .select(PRODUCT_SELECT)
    .in('id', rows.map((row) => row.product_id));

  if (error) throw toAppError(error, 'getCart:products');

  const products = indexBy(
    (data ?? []).map((row) => mapProduct(row as unknown as RawProductRow)),
    (product) => product.id,
  );

  const lines: CartLine[] = [];
  for (const row of rows) {
    const product = products.get(row.product_id);
    // A product that RLS now hides (deactivated) simply drops out of the cart.
    if (!product) continue;
    lines.push({
      id: row.id,
      product_id: row.product_id,
      quantity: row.quantity,
      product,
      line_total: round2(product.price * row.quantity),
      issue: evaluateLine(product, row.quantity),
    });
  }

  return summarise(lines);
}

async function requirePurchasable(
  db: TypedSupabaseClient,
  productId: string,
): Promise<ProductWithRelations> {
  const { data, error } = await db
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('id', productId)
    .maybeSingle();

  if (error) throw toAppError(error, 'cart:product');
  if (!data) throw AppError.notFound('We could not find that product.');

  const product = mapProduct(data as unknown as RawProductRow);
  if (!product.is_active) throw AppError.conflict('This product is no longer available.');
  return product;
}

export async function addToCart(
  db: TypedSupabaseClient,
  userId: string,
  productId: string,
  quantity: number,
): Promise<CartSummary> {
  const product = await requirePurchasable(db, productId);

  const { data: existing, error: lookupError } = await db
    .from('cart_items')
    .select('id, quantity')
    .eq('user_id', userId)
    .eq('product_id', productId)
    .maybeSingle();

  if (lookupError) throw toAppError(lookupError, 'addToCart:lookup');

  const desired = (existing?.quantity ?? 0) + quantity;
  const capped = Math.min(desired, MAX_CART_QUANTITY, Math.max(product.stock_quantity, 0));

  if (capped <= 0) {
    throw new AppError('OUT_OF_STOCK', 'This product is currently out of stock.', 409);
  }

  if (existing) {
    const { error } = await db
      .from('cart_items')
      .update({ quantity: capped, updated_at: new Date().toISOString() })
      .eq('id', existing.id);
    if (error) throw toAppError(error, 'addToCart:update');
  } else {
    const { error } = await db
      .from('cart_items')
      .insert({ user_id: userId, product_id: productId, quantity: capped });
    if (error) throw toAppError(error, 'addToCart:insert');
  }

  return getCart(db, userId);
}

export async function updateCartItem(
  db: TypedSupabaseClient,
  userId: string,
  itemId: string,
  quantity: number,
): Promise<CartSummary> {
  if (quantity <= 0) return removeCartItem(db, userId, itemId);

  const { data: item, error: lookupError } = await db
    .from('cart_items')
    .select('id, product_id')
    .eq('id', itemId)
    .maybeSingle();

  if (lookupError) throw toAppError(lookupError, 'updateCartItem:lookup');
  if (!item) throw AppError.notFound('That cart item no longer exists.');

  const product = await requirePurchasable(db, item.product_id);
  if (quantity > product.stock_quantity) {
    throw new AppError(
      'OUT_OF_STOCK',
      product.stock_quantity > 0
        ? `Only ${product.stock_quantity} left in stock.`
        : 'This product is currently out of stock.',
      409,
    );
  }

  const { error } = await db
    .from('cart_items')
    .update({ quantity, updated_at: new Date().toISOString() })
    .eq('id', itemId);

  if (error) throw toAppError(error, 'updateCartItem');
  return getCart(db, userId);
}

export async function removeCartItem(
  db: TypedSupabaseClient,
  userId: string,
  itemId: string,
): Promise<CartSummary> {
  const { error } = await db.from('cart_items').delete().eq('id', itemId);
  if (error) throw toAppError(error, 'removeCartItem');
  return getCart(db, userId);
}

export async function clearCart(
  db: TypedSupabaseClient,
  userId: string,
): Promise<CartSummary> {
  const { error } = await db.from('cart_items').delete().eq('user_id', userId);
  if (error) throw toAppError(error, 'clearCart');
  return EMPTY_CART;
}
