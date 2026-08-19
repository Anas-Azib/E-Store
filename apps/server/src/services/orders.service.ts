import type { TypedSupabaseClient } from '@estore/database';
import type {
  DigitalKeysStatus,
  OrderDetail,
  OrderWithRelations,
  ReleasedDigitalKey,
} from '@estore/types';
import { AppError } from '@estore/utils';
import { serviceClient } from '../config/supabase';
import { logger } from '../utils/logger';
import { num, toOne } from './mappers';
import { throwSupabaseError } from '../utils/supabaseError';
import { releaseDigitalKeysForOrder, restoreStock } from './inventory.service';

const ORDER_SELECT = `
  *,
  items:order_items(*),
  payment:payments(*)
`;

interface RawOrder {
  items?: unknown;
  payment?: unknown;
  [key: string]: unknown;
}

function normaliseOrder(row: RawOrder): OrderWithRelations {
  const { items, payment, ...order } = row;
  const orderRow = order as unknown as OrderWithRelations;

  return {
    ...orderRow,
    subtotal: num(orderRow.subtotal),
    delivery_fee: num(orderRow.delivery_fee),
    total: num(orderRow.total),
    items: (Array.isArray(items) ? items : []).map((item) => {
      const record = item as OrderWithRelations['items'][number];
      return { ...record, unit_price: num(record.unit_price) };
    }),
    payment: (() => {
      const record = toOne(payment as never);
      if (!record) return null;
      const paymentRow = record as OrderWithRelations['payment'];
      return paymentRow ? { ...paymentRow, amount: num(paymentRow.amount) } : null;
    })(),
  };
}

export async function hydrateOrder(
  db: TypedSupabaseClient,
  orderId: string,
): Promise<OrderWithRelations> {
  const { data, error } = await db.from('orders').select(ORDER_SELECT).eq('id', orderId).maybeSingle();
  if (error) throwSupabaseError(error, { operation: 'hydrateOrder' });
  if (!data) throw AppError.notFound('That order could not be found.');
  return normaliseOrder(data as RawOrder);
}

export async function listOrders(
  db: TypedSupabaseClient,
  userId: string,
): Promise<OrderWithRelations[]> {
  const { data, error } = await db
    .from('orders')
    .select(ORDER_SELECT)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throwSupabaseError(error, { operation: 'listOrders' });
  return (data ?? []).map((row) => normaliseOrder(row as RawOrder));
}

/**
 * Digital codes are released to exactly one place: the owner of a paid order.
 * The query is keyed on the order id *and* the key being marked `sold`, which
 * only happens once payment is confirmed.
 */
export async function getOrderDetail(
  db: TypedSupabaseClient,
  userId: string,
  orderId: string,
): Promise<OrderDetail> {
  const { data, error } = await db
    .from('orders')
    .select(ORDER_SELECT)
    .eq('id', orderId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throwSupabaseError(error, { operation: 'getOrderDetail' });
  if (!data) throw AppError.notFound('That order could not be found.');

  const order = normaliseOrder(data as RawOrder);
  const hasDigital = order.product_type === 'digital' || order.product_type === 'mixed';

  let keys: ReleasedDigitalKey[] = [];
  let status: DigitalKeysStatus = 'not_applicable';

  if (hasDigital) {
    if (order.payment_status !== 'paid') {
      status = 'awaiting_payment';
    } else {
      keys = await loadReleasedKeys(orderId);
      status = keys.length > 0 ? 'released' : 'unavailable';
    }
  }

  return { ...order, digital_keys: keys, digital_keys_status: status };
}

/**
 * Loads the codes released to a paid order.
 *
 * `digital_product_keys` and `digital_products` both hang off `products`, and
 * there is no direct foreign key between them — so PostgREST cannot embed one
 * inside the other. The delivery metadata is fetched in a second query and
 * merged by product id.
 */
async function loadReleasedKeys(orderId: string): Promise<ReleasedDigitalKey[]> {
  const db = serviceClient();

  const { data, error } = await db
    .from('digital_product_keys')
    .select('id, code, sold_at, product_id, product:products(name)')
    .eq('order_id', orderId)
    .eq('status', 'sold');

  if (error) throwSupabaseError(error, { operation: 'loadReleasedKeys' });

  const rows = (data ?? []) as unknown as Array<{
    id: string;
    code: string;
    sold_at: string | null;
    product_id: string;
    product?: { name: string } | Array<{ name: string }> | null;
  }>;

  if (rows.length === 0) return [];

  const productIds = [...new Set(rows.map((row) => row.product_id))];
  const { data: deliveryRows, error: deliveryError } = await db
    .from('digital_products')
    .select('product_id, delivery_type, instructions')
    .in('product_id', productIds);

  if (deliveryError) {
    // Delivery copy is presentational; the code itself is what matters.
    logger.warn('loadReleasedKeys: delivery metadata unavailable', {
      orderId,
      message: deliveryError.message,
    });
  }

  const deliveryByProduct = new Map(
    (deliveryRows ?? []).map((row) => [row.product_id, row] as const),
  );

  return rows.map((row) => {
    const product = toOne(row.product);
    const delivery = deliveryByProduct.get(row.product_id);
    return {
      key_id: row.id,
      order_id: orderId,
      product_id: row.product_id,
      product_name: product?.name ?? 'Digital product',
      code: row.code,
      delivery_type: delivery?.delivery_type ?? null,
      instructions: delivery?.instructions ?? null,
      sold_at: row.sold_at,
    };
  });
}

/**
 * A customer may cancel only while the order is still pending and unpaid.
 * Cancelling returns stock and releases any reserved codes.
 */
export async function cancelOrder(
  db: TypedSupabaseClient,
  userId: string,
  orderId: string,
): Promise<OrderWithRelations> {
  const { data, error } = await db
    .from('orders')
    .select('id, status, payment_status')
    .eq('id', orderId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throwSupabaseError(error, { operation: 'cancelOrder:lookup' });
  if (!data) throw AppError.notFound('That order could not be found.');

  if (data.payment_status === 'paid') {
    throw AppError.conflict('This order has already been paid. Contact support to arrange a refund.');
  }
  if (data.status !== 'pending' && data.status !== 'confirmed') {
    throw AppError.conflict('This order can no longer be cancelled.');
  }

  await releaseOrderReservations(orderId);

  const service = serviceClient();
  const { error: updateError } = await service
    .from('orders')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', orderId)
    .eq('user_id', userId);

  if (updateError) throwSupabaseError(updateError, { operation: 'cancelOrder:update' });

  await service.from('payments').update({ status: 'failed' }).eq('order_id', orderId).eq('status', 'pending');

  return hydrateOrder(service, orderId);
}

/** Shared by customer cancellation and admin cancellation. */
export async function releaseOrderReservations(orderId: string): Promise<void> {
  const service = serviceClient();

  const { data: items, error } = await service
    .from('order_items')
    .select('product_id, quantity')
    .eq('order_id', orderId);

  if (error) throwSupabaseError(error, { operation: 'releaseOrderReservations' });

  await releaseDigitalKeysForOrder(orderId);

  for (const item of items ?? []) {
    if (!item.product_id) continue;
    await restoreStock(item.product_id, item.quantity);
  }
}
