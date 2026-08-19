import { AppError } from '@estore/utils';
import { serviceClient } from '../config/supabase';
import { logger } from '../utils/logger';
import { throwSupabaseError } from '../utils/supabaseError';

const CAS_ATTEMPTS = 5;

/**
 * Decrements stock with compare-and-set semantics.
 *
 * PostgREST cannot express `stock = stock - n`, so we read the current value and
 * write the new one only if nobody changed it in between. The update is
 * rejected (0 rows) on a race, and we retry. Stock can never go negative and a
 * concurrent buyer can never over-sell the same unit.
 */
export async function reserveStock(productId: string, quantity: number): Promise<void> {
  if (quantity <= 0) return;
  const db = serviceClient();

  for (let attempt = 0; attempt < CAS_ATTEMPTS; attempt += 1) {
    const { data: current, error: readError } = await db
      .from('products')
      .select('stock_quantity, name')
      .eq('id', productId)
      .maybeSingle();

    if (readError) throwSupabaseError(readError, { operation: 'reserveStock:read' });
    if (!current) throw AppError.notFound('That product no longer exists.');

    if (current.stock_quantity < quantity) {
      throw new AppError(
        'OUT_OF_STOCK',
        current.stock_quantity > 0
          ? `Only ${current.stock_quantity} of “${current.name}” left in stock.`
          : `“${current.name}” is out of stock.`,
        409,
      );
    }

    const next = current.stock_quantity - quantity;
    const { data: updated, error: writeError } = await db
      .from('products')
      .update({ stock_quantity: next, updated_at: new Date().toISOString() })
      .eq('id', productId)
      .eq('stock_quantity', current.stock_quantity)
      .select('id');

    if (writeError) throwSupabaseError(writeError, { operation: 'reserveStock:write' });
    if (updated && updated.length > 0) return;

    logger.warn('reserveStock: lost the compare-and-set race, retrying', { productId, attempt });
  }

  throw AppError.conflict('Stock is changing too quickly right now. Please try again.');
}

/** Puts stock back after a cancelled or failed order. */
export async function restoreStock(productId: string, quantity: number): Promise<void> {
  if (quantity <= 0) return;
  const db = serviceClient();

  for (let attempt = 0; attempt < CAS_ATTEMPTS; attempt += 1) {
    const { data: current, error: readError } = await db
      .from('products')
      .select('stock_quantity')
      .eq('id', productId)
      .maybeSingle();

    if (readError) throwSupabaseError(readError, { operation: 'restoreStock:read' });
    if (!current) return;

    const { data: updated, error: writeError } = await db
      .from('products')
      .update({
        stock_quantity: current.stock_quantity + quantity,
        updated_at: new Date().toISOString(),
      })
      .eq('id', productId)
      .eq('stock_quantity', current.stock_quantity)
      .select('id');

    if (writeError) throwSupabaseError(writeError, { operation: 'restoreStock:write' });
    if (updated && updated.length > 0) return;
    logger.warn('restoreStock: retrying after a concurrent change', { productId, attempt });
  }

  logger.error('restoreStock: gave up after repeated conflicts', { productId, quantity });
}

export async function countAvailableKeys(productId: string): Promise<number> {
  const { count, error } = await serviceClient()
    .from('digital_product_keys')
    .select('id', { count: 'exact', head: true })
    .eq('product_id', productId)
    .eq('status', 'available');

  if (error) throwSupabaseError(error, { operation: 'countAvailableKeys' });
  return count ?? 0;
}

/**
 * Claims `quantity` digital keys for an order, one row at a time, each guarded
 * by `status = 'available'` so two simultaneous buyers can never receive the
 * same code. Returns the ids actually claimed — the caller compensates if the
 * count is short.
 */
export async function reserveDigitalKeys(
  productId: string,
  orderId: string,
  quantity: number,
): Promise<string[]> {
  if (quantity <= 0) return [];
  const db = serviceClient();

  const { data: candidates, error } = await db
    .from('digital_product_keys')
    .select('id')
    .eq('product_id', productId)
    .eq('status', 'available')
    .order('created_at', { ascending: true })
    .limit(quantity * 3 + 5);

  if (error) throwSupabaseError(error, { operation: 'reserveDigitalKeys:list' });

  const claimed: string[] = [];
  for (const candidate of candidates ?? []) {
    if (claimed.length >= quantity) break;

    const { data: updated, error: claimError } = await db
      .from('digital_product_keys')
      .update({ status: 'reserved', order_id: orderId })
      .eq('id', candidate.id)
      .eq('status', 'available')
      .select('id');

    if (claimError) throwSupabaseError(claimError, { operation: 'reserveDigitalKeys:claim' });
    if (updated && updated.length > 0) claimed.push(candidate.id);
  }

  return claimed;
}

/** Returns reserved keys to the pool (order cancelled or checkout rolled back). */
export async function releaseDigitalKeys(keyIds: string[]): Promise<void> {
  if (keyIds.length === 0) return;
  const { error } = await serviceClient()
    .from('digital_product_keys')
    .update({ status: 'available', order_id: null, sold_at: null })
    .in('id', keyIds)
    .eq('status', 'reserved');

  if (error) {
    logger.error('releaseDigitalKeys failed', { keyIds, message: error.message });
  }
}

export async function releaseDigitalKeysForOrder(orderId: string): Promise<void> {
  const { error } = await serviceClient()
    .from('digital_product_keys')
    .update({ status: 'available', order_id: null, sold_at: null })
    .eq('order_id', orderId)
    .eq('status', 'reserved');

  if (error) {
    logger.error('releaseDigitalKeysForOrder failed', { orderId, message: error.message });
  }
}

/**
 * Promotes an order's reserved keys to `sold`. This is the moment a code
 * becomes visible to the customer, and it only happens once the order is paid.
 */
export async function markOrderKeysSold(orderId: string): Promise<number> {
  const db = serviceClient();
  const { data, error } = await db
    .from('digital_product_keys')
    .update({ status: 'sold', sold_at: new Date().toISOString() })
    .eq('order_id', orderId)
    .eq('status', 'reserved')
    .select('id');

  if (error) throwSupabaseError(error, { operation: 'markOrderKeysSold' });
  return data?.length ?? 0;
}
