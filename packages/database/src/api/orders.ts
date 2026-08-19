import type {
  CheckoutInput,
  CheckoutResult,
  DigitalKeysStatus,
  OrderDetail,
  OrderWithRelations,
  ReleasedDigitalKey,
} from '@estore/types';
import { AppError } from '@estore/utils';
import type { TypedSupabaseClient } from '../client';
import { toAppError } from './errors';
import { num, toOne } from './shared';

const ORDER_SELECT = `
  *,
  items:order_items(*),
  payment:payments(*)
`;

function normaliseOrder(row: Record<string, unknown>): OrderWithRelations {
  const { items, payment, ...rest } = row;
  const order = rest as unknown as OrderWithRelations;

  return {
    ...order,
    subtotal: num(order.subtotal),
    delivery_fee: num(order.delivery_fee),
    total: num(order.total),
    items: (Array.isArray(items) ? items : []).map((item) => {
      const record = item as OrderWithRelations['items'][number];
      return { ...record, unit_price: num(record.unit_price) };
    }),
    payment: (() => {
      const record = toOne(payment as never) as OrderWithRelations['payment'];
      return record ? { ...record, amount: num(record.amount) } : null;
    })(),
  };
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

  if (error) throw toAppError(error, 'listOrders');
  return (data ?? []).map((row) => normaliseOrder(row as Record<string, unknown>));
}

/**
 * Reads one order plus, when it is paid, the digital codes attached to it.
 *
 * The key query carries no ownership filter of its own — it does not need one.
 * The `digital_product_keys` policy only returns a row when the key is sold and
 * its order belongs to the caller, so this is safe by construction rather than
 * by remembering to add a `where`.
 */
export async function getOrderDetail(
  db: TypedSupabaseClient,
  orderId: string,
): Promise<OrderDetail> {
  const { data, error } = await db
    .from('orders')
    .select(ORDER_SELECT)
    .eq('id', orderId)
    .maybeSingle();

  if (error) throw toAppError(error, 'getOrderDetail');
  if (!data) throw AppError.notFound('That order could not be found.');

  const order = normaliseOrder(data as Record<string, unknown>);
  const hasDigital = order.product_type === 'digital' || order.product_type === 'mixed';

  let keys: ReleasedDigitalKey[] = [];
  let status: DigitalKeysStatus = 'not_applicable';

  if (hasDigital) {
    if (order.payment_status !== 'paid') {
      status = 'awaiting_payment';
    } else {
      keys = await loadReleasedKeys(db, orderId);
      status = keys.length > 0 ? 'released' : 'unavailable';
    }
  }

  return { ...order, digital_keys: keys, digital_keys_status: status };
}

async function loadReleasedKeys(
  db: TypedSupabaseClient,
  orderId: string,
): Promise<ReleasedDigitalKey[]> {
  const { data, error } = await db
    .from('digital_product_keys')
    .select('id, code, sold_at, product_id, product:products(name)')
    .eq('order_id', orderId);

  if (error) throw toAppError(error, 'loadReleasedKeys');

  const rows = (data ?? []) as unknown as Array<{
    id: string;
    code: string;
    sold_at: string | null;
    product_id: string;
    product?: { name: string } | Array<{ name: string }> | null;
  }>;
  if (rows.length === 0) return [];

  // `digital_products` and `digital_product_keys` both hang off `products` with
  // no foreign key between them, so the delivery copy is a second lookup.
  const { data: delivery } = await db
    .from('digital_products')
    .select('product_id, delivery_type, instructions')
    .in('product_id', [...new Set(rows.map((row) => row.product_id))]);

  const byProduct = new Map((delivery ?? []).map((row) => [row.product_id, row]));

  return rows.map((row) => {
    const product = toOne(row.product);
    const meta = byProduct.get(row.product_id);
    return {
      key_id: row.id,
      order_id: orderId,
      product_id: row.product_id,
      product_name: product?.name ?? 'Digital product',
      code: row.code,
      delivery_type: meta?.delivery_type ?? null,
      instructions: meta?.instructions ?? null,
      sold_at: row.sold_at,
    };
  });
}

/** Explains what actually happened with payment — never claims a charge. */
function paymentNotice(method: string): string {
  if (method === 'cash') {
    return 'Cash on delivery selected. Payment is collected when the order is handed over; your order is recorded as awaiting payment.';
  }
  // Card orders are created before payment: the customer is sent to the card
  // form next, and the order only becomes paid once the payment is verified
  // server-side. Nothing has been charged at this point.
  return 'Your order has been created and is awaiting payment. Nothing has been charged yet — complete the card payment to confirm it.';
}

/**
 * Places an order.
 *
 * Everything that matters happens inside `create_order` in the database: prices
 * are read from the products table, stock is taken atomically, and one digital
 * code per unit is reserved with SKIP LOCKED. Nothing about money is passed in.
 */
export async function checkout(
  db: TypedSupabaseClient,
  input: CheckoutInput,
): Promise<CheckoutResult> {
  const { data: orderId, error } = await db.rpc('create_order', {
    p_payment_method: input.payment_method,
    p_address_id: input.address_id ?? null,
    p_shipping: (input.shipping_address ?? null) as never,
    p_save_address: input.save_address ?? false,
    p_direct: (input.direct ?? null) as never,
  });

  if (error) throw toAppError(error, 'createOrder');
  if (!orderId) throw AppError.internal('The order could not be created.');

  const order = await getOrderDetail(db, orderId);

  return {
    order,
    payment_notice: paymentNotice(input.payment_method),
    digital_keys_reserved: order.product_type === 'physical' ? 0 : countDigitalUnits(order),
  };
}

function countDigitalUnits(order: OrderWithRelations): number {
  return order.items.reduce((sum, item) => sum + item.quantity, 0);
}

export async function cancelOrder(db: TypedSupabaseClient, orderId: string): Promise<void> {
  const { error } = await db.rpc('cancel_order', { p_order_id: orderId });
  if (error) throw toAppError(error, 'cancelOrder');
}
