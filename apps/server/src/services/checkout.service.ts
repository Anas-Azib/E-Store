import type { TypedSupabaseClient } from '@estore/database';
import type {
  AddressInput,
  CheckoutInput,
  CheckoutResult,
  OrderWithRelations,
  PaymentMethod,
  ProductWithRelations,
  TablesInsert,
} from '@estore/types';
import { DEFAULT_CURRENCY } from '@estore/types';
import { AppError, computeTotals, round2 } from '@estore/utils';
import { anonClient, serviceClient } from '../config/supabase';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { PRODUCT_SELECT, mapProduct, num, type RawProductRow } from './mappers';
import { throwSupabaseError } from '../utils/supabaseError';
import {
  countAvailableKeys,
  releaseDigitalKeys,
  reserveDigitalKeys,
  reserveStock,
  restoreStock,
} from './inventory.service';
import { hydrateOrder } from './orders.service';

interface CheckoutLine {
  product: ProductWithRelations;
  quantity: number;
}

type ShippingSnapshot = Pick<
  TablesInsert<'orders'>,
  | 'shipping_name'
  | 'shipping_phone'
  | 'shipping_country'
  | 'shipping_city'
  | 'shipping_district'
  | 'shipping_street'
  | 'shipping_building'
  | 'shipping_postal_code'
>;

/**
 * Builds the authoritative line list. Prices, stock and availability always
 * come from the database — nothing about money or quantity is taken from the
 * request body except the requested quantity itself.
 */
async function resolveLines(
  db: TypedSupabaseClient,
  userId: string,
  input: CheckoutInput,
): Promise<{ lines: CheckoutLine[]; fromCart: boolean }> {
  if (input.direct) {
    const { data, error } = await anonClient
      .from('products')
      .select(PRODUCT_SELECT)
      .eq('id', input.direct.product_id)
      .maybeSingle();

    if (error) throwSupabaseError(error, { operation: 'checkout:directProduct' });
    if (!data) throw AppError.notFound('We could not find that product.');

    return {
      lines: [{ product: mapProduct(data as unknown as RawProductRow), quantity: input.direct.quantity }],
      fromCart: false,
    };
  }

  const { data: cartRows, error: cartError } = await db
    .from('cart_items')
    .select('product_id, quantity')
    .eq('user_id', userId);

  if (cartError) throwSupabaseError(cartError, { operation: 'checkout:cart' });
  if (!cartRows || cartRows.length === 0) {
    throw new AppError('CART_EMPTY', 'Your cart is empty.', 400);
  }

  const { data: products, error: productsError } = await anonClient
    .from('products')
    .select(PRODUCT_SELECT)
    .in(
      'id',
      cartRows.map((row) => row.product_id),
    );

  if (productsError) throwSupabaseError(productsError, { operation: 'checkout:cartProducts' });

  const byId = new Map(
    (products ?? []).map((row) => {
      const product = mapProduct(row as unknown as RawProductRow);
      return [product.id, product] as const;
    }),
  );

  const lines: CheckoutLine[] = [];
  for (const row of cartRows) {
    const product = byId.get(row.product_id);
    if (!product) {
      throw AppError.conflict('An item in your cart is no longer available. Please review your cart.');
    }
    lines.push({ product, quantity: row.quantity });
  }
  return { lines, fromCart: true };
}

/** Server-side availability gate — the browser's opinion is never consulted. */
async function assertAvailability(lines: CheckoutLine[]): Promise<void> {
  for (const line of lines) {
    const { product, quantity } = line;

    if (!product.is_active) {
      throw AppError.conflict(`“${product.name}” is no longer available.`);
    }
    if (quantity <= 0) {
      throw AppError.badRequest('Quantities must be at least 1.');
    }
    if (product.stock_quantity < quantity) {
      throw new AppError(
        'OUT_OF_STOCK',
        product.stock_quantity > 0
          ? `Only ${product.stock_quantity} of “${product.name}” left in stock.`
          : `“${product.name}” is out of stock.`,
        409,
      );
    }
    if (product.product_type === 'digital') {
      const available = await countAvailableKeys(product.id);
      if (available < quantity) {
        throw new AppError(
          'NO_DIGITAL_KEYS',
          available > 0
            ? `Only ${available} code${available === 1 ? '' : 's'} left for “${product.name}”.`
            : `“${product.name}” has no codes left in stock right now.`,
          409,
        );
      }
    }
  }
}

async function resolveShipping(
  db: TypedSupabaseClient,
  userId: string,
  input: CheckoutInput,
  needsShipping: boolean,
): Promise<ShippingSnapshot> {
  if (!needsShipping) {
    return {
      shipping_name: null,
      shipping_phone: null,
      shipping_country: null,
      shipping_city: null,
      shipping_district: null,
      shipping_street: null,
      shipping_building: null,
      shipping_postal_code: null,
    };
  }

  if (input.address_id) {
    const { data, error } = await db
      .from('addresses')
      .select('*')
      .eq('id', input.address_id)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throwSupabaseError(error, { operation: 'checkout:address' });
    if (!data) throw AppError.notFound('That saved address could not be found.');

    return {
      shipping_name: data.full_name,
      shipping_phone: data.phone,
      shipping_country: data.country,
      shipping_city: data.city,
      shipping_district: data.district,
      shipping_street: data.street,
      shipping_building: data.building,
      shipping_postal_code: data.postal_code,
    };
  }

  const address = input.shipping_address;
  if (!address) {
    throw AppError.validation('A delivery address is required for physical products.', {
      shipping_address: 'Choose a saved address or enter a new one.',
    });
  }

  if (input.save_address) {
    await saveAddress(db, userId, address);
  }

  return {
    shipping_name: address.full_name,
    shipping_phone: address.phone,
    shipping_country: address.country,
    shipping_city: address.city,
    shipping_district: address.district ?? null,
    shipping_street: address.street,
    shipping_building: address.building ?? null,
    shipping_postal_code: address.postal_code ?? null,
  };
}

async function saveAddress(
  db: TypedSupabaseClient,
  userId: string,
  address: Omit<AddressInput, 'is_default'>,
): Promise<void> {
  const { error } = await db.from('addresses').insert({
    user_id: userId,
    full_name: address.full_name,
    phone: address.phone,
    country: address.country,
    city: address.city,
    district: address.district ?? null,
    street: address.street,
    building: address.building ?? null,
    postal_code: address.postal_code ?? null,
  });
  // A failure to remember the address must not fail the purchase.
  if (error) logger.warn('checkout: could not save address', { message: error.message });
}

function paymentNotice(method: PaymentMethod): string {
  if (method === 'cash') {
    return 'Cash on delivery selected. Payment is collected when the order is handed over; your order is recorded as awaiting payment.';
  }
  if (!env.payment.isConfigured) {
    return 'No card payment gateway is configured on this deployment, so no card was charged. Your order is recorded as awaiting payment and store staff will follow up.';
  }
  return 'Card payment is pending authorisation with the configured provider.';
}

/**
 * Places an order.
 *
 * There is no multi-statement transaction available over PostgREST, so the
 * steps below are ordered so that every side effect can be undone, and a
 * compensating rollback runs if any later step fails.
 */
export async function checkout(
  db: TypedSupabaseClient,
  userId: string,
  input: CheckoutInput,
): Promise<CheckoutResult> {
  const service = serviceClient();
  const { lines, fromCart } = await resolveLines(db, userId, input);
  await assertAvailability(lines);

  const totals = computeTotals(
    lines.map((line) => ({
      price: line.product.price,
      quantity: line.quantity,
      product_type: line.product.product_type,
    })),
  );

  if (totals.item_count === 0 || totals.product_type === null) {
    throw new AppError('CART_EMPTY', 'There is nothing to check out.', 400);
  }

  const shipping = await resolveShipping(db, userId, input, totals.has_physical);
  const currency = lines[0]?.product.currency ?? DEFAULT_CURRENCY;
  const method = input.payment_method as PaymentMethod;

  const { data: orderRow, error: orderError } = await service
    .from('orders')
    .insert({
      user_id: userId,
      status: 'pending',
      payment_method: method,
      payment_status: 'pending',
      subtotal: totals.subtotal,
      delivery_fee: totals.delivery_fee,
      total: totals.total,
      product_type: totals.product_type,
      ...shipping,
    })
    .select('*')
    .single();

  if (orderError) throwSupabaseError(orderError, { operation: 'checkout:createOrder' });
  const order = orderRow;

  const stockTaken: Array<{ productId: string; quantity: number }> = [];
  const keysTaken: string[] = [];

  const rollback = async (reason: string) => {
    logger.warn('checkout: rolling back order', { orderId: order.id, reason });
    await releaseDigitalKeys(keysTaken);
    for (const entry of stockTaken) await restoreStock(entry.productId, entry.quantity);
    await service.from('payments').delete().eq('order_id', order.id);
    await service.from('order_items').delete().eq('order_id', order.id);
    const { error } = await service.from('orders').delete().eq('id', order.id);
    if (error) {
      // Could not remove it — make sure it can never be fulfilled.
      await service.from('orders').update({ status: 'cancelled' }).eq('id', order.id);
    }
  };

  try {
    const items: Array<TablesInsert<'order_items'>> = lines.map((line) => ({
      order_id: order.id,
      product_id: line.product.id,
      product_name: line.product.name,
      product_sku: line.product.sku,
      unit_price: round2(line.product.price),
      quantity: line.quantity,
    }));

    const { error: itemsError } = await service.from('order_items').insert(items);
    if (itemsError) throwSupabaseError(itemsError, { operation: 'checkout:orderItems' });

    for (const line of lines) {
      await reserveStock(line.product.id, line.quantity);
      stockTaken.push({ productId: line.product.id, quantity: line.quantity });
    }

    for (const line of lines) {
      if (line.product.product_type !== 'digital') continue;
      const claimed = await reserveDigitalKeys(line.product.id, order.id, line.quantity);
      keysTaken.push(...claimed);
      if (claimed.length < line.quantity) {
        throw new AppError(
          'NO_DIGITAL_KEYS',
          `“${line.product.name}” ran out of codes while you were checking out. Nothing was charged.`,
          409,
        );
      }
    }

    const { error: paymentError } = await service.from('payments').insert({
      order_id: order.id,
      payment_method: method,
      amount: totals.total,
      currency,
      status: 'pending',
      transaction_id: null,
    });
    if (paymentError) throwSupabaseError(paymentError, { operation: 'checkout:payment' });

    if (fromCart) {
      const { error: clearError } = await db.from('cart_items').delete().eq('user_id', userId);
      if (clearError) logger.warn('checkout: cart not cleared', { message: clearError.message });
    }
  } catch (error) {
    await rollback(error instanceof Error ? error.message : 'unknown error');
    throw error;
  }

  const hydrated: OrderWithRelations = await hydrateOrder(service, order.id);

  logger.info('order placed', {
    orderId: order.id,
    userId,
    total: num(order.total),
    type: order.product_type,
    keys: keysTaken.length,
  });

  return {
    order: hydrated,
    payment_notice: paymentNotice(method),
    digital_keys_reserved: keysTaken.length,
  };
}
