import type { TypedSupabaseClient } from '@estore/database';
import type { CartLine, CartLineIssue, CartSummary, ProductWithRelations } from '@estore/types';
import { DEFAULT_CURRENCY, MAX_CART_QUANTITY } from '@estore/types';
import { AppError, computeTotals, indexBy, round2 } from '@estore/utils';
import { anonClient } from '../config/supabase';
import { PRODUCT_SELECT, mapProduct, type RawProductRow } from './mappers';
import { throwSupabaseError } from '../utils/supabaseError';

async function loadProducts(ids: string[]): Promise<Map<string, ProductWithRelations>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await anonClient.from('products').select(PRODUCT_SELECT).in('id', ids);
  if (error) throwSupabaseError(error, { operation: 'cart:loadProducts' });
  const products = (data ?? []).map((row) => mapProduct(row as unknown as RawProductRow));
  return indexBy(products, (product) => product.id);
}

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

export function summarise(lines: CartLine[]): CartSummary {
  const totals = computeTotals(
    lines.map((line) => ({
      price: line.product.price,
      quantity: line.quantity,
      product_type: line.product.product_type,
    })),
  );

  const currency = lines[0]?.product.currency ?? DEFAULT_CURRENCY;

  return {
    items: lines,
    totals: {
      subtotal: totals.subtotal,
      delivery_fee: totals.delivery_fee,
      total: totals.total,
      currency,
      item_count: totals.item_count,
      product_type: totals.product_type,
      has_physical: totals.has_physical,
      has_digital: totals.has_digital,
    },
    has_blocking_issues: lines.some((line) => line.issue !== null),
  };
}

export async function getCart(db: TypedSupabaseClient, userId: string): Promise<CartSummary> {
  const { data, error } = await db
    .from('cart_items')
    .select('id, product_id, quantity, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (error) throwSupabaseError(error, { operation: 'getCart' });

  const rows = data ?? [];
  const products = await loadProducts(rows.map((row) => row.product_id));

  const lines: CartLine[] = [];
  for (const row of rows) {
    const product = products.get(row.product_id);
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

async function requirePurchasableProduct(productId: string): Promise<ProductWithRelations> {
  const { data, error } = await anonClient
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('id', productId)
    .maybeSingle();

  if (error) throwSupabaseError(error, { operation: 'cart:requireProduct' });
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
  const product = await requirePurchasableProduct(productId);

  const { data: existing, error: existingError } = await db
    .from('cart_items')
    .select('id, quantity')
    .eq('user_id', userId)
    .eq('product_id', productId)
    .maybeSingle();

  if (existingError) throwSupabaseError(existingError, { operation: 'addToCart:lookup' });

  const desired = (existing?.quantity ?? 0) + quantity;
  const capped = Math.min(desired, MAX_CART_QUANTITY, Math.max(product.stock_quantity, 0));

  if (capped <= 0) {
    throw new AppError('OUT_OF_STOCK', 'This product is currently out of stock.', 409);
  }
  if (capped < desired && capped === product.stock_quantity) {
    // Not an error: cap silently, the returned cart shows the adjusted quantity.
  }

  if (existing) {
    const { error } = await db
      .from('cart_items')
      .update({ quantity: capped, updated_at: new Date().toISOString() })
      .eq('id', existing.id)
      .eq('user_id', userId);
    if (error) throwSupabaseError(error, { operation: 'addToCart:update' });
  } else {
    const { error } = await db
      .from('cart_items')
      .insert({ user_id: userId, product_id: productId, quantity: capped });
    if (error) throwSupabaseError(error, { operation: 'addToCart:insert' });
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

  const { data: item, error: itemError } = await db
    .from('cart_items')
    .select('id, product_id')
    .eq('id', itemId)
    .eq('user_id', userId)
    .maybeSingle();

  if (itemError) throwSupabaseError(itemError, { operation: 'updateCartItem:lookup' });
  if (!item) throw AppError.notFound('That cart item no longer exists.');

  const product = await requirePurchasableProduct(item.product_id);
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
    .eq('id', itemId)
    .eq('user_id', userId);

  if (error) throwSupabaseError(error, { operation: 'updateCartItem' });
  return getCart(db, userId);
}

export async function removeCartItem(
  db: TypedSupabaseClient,
  userId: string,
  itemId: string,
): Promise<CartSummary> {
  const { error } = await db.from('cart_items').delete().eq('id', itemId).eq('user_id', userId);
  if (error) throwSupabaseError(error, { operation: 'removeCartItem' });
  return getCart(db, userId);
}

export async function clearCart(db: TypedSupabaseClient, userId: string): Promise<CartSummary> {
  const { error } = await db.from('cart_items').delete().eq('user_id', userId);
  if (error) throwSupabaseError(error, { operation: 'clearCart' });
  return getCart(db, userId);
}
