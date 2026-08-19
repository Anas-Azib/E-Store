import type {
  AdminCustomer,
  AdminOrderRow,
  OrderDetail,
  OrderStatus,
  OrderStatusUpdateInput,
  Paginated,
  PaymentStatus,
  ReleasedDigitalKey,
  TablesUpdate,
} from '@estore/types';
import { ADMIN_ACTIONS, ORDER_STATUS_TRANSITIONS } from '@estore/types';
import { AppError } from '@estore/utils';
import { serviceClient } from '../../config/supabase';
import { num, toOne } from '../mappers';
import { throwSupabaseError } from '../../utils/supabaseError';
import { recordAdminAction } from '../audit.service';
import { markOrderKeysSold } from '../inventory.service';
import { hydrateOrder, releaseOrderReservations } from '../orders.service';

export interface AdminOrderFilters {
  status?: OrderStatus;
  payment_status?: PaymentStatus;
  q?: string;
  page?: number;
  page_size?: number;
}

export async function adminListOrders(
  filters: AdminOrderFilters,
): Promise<Paginated<AdminOrderRow>> {
  const db = serviceClient();
  const page = filters.page ?? 1;
  const pageSize = filters.page_size ?? 25;
  const from = (page - 1) * pageSize;

  let query = db
    .from('orders')
    .select('*, customer:profiles(full_name, email), items:order_items(id)', { count: 'exact' });

  if (filters.status) query = query.eq('status', filters.status);
  if (filters.payment_status) query = query.eq('payment_status', filters.payment_status);
  if (filters.q) {
    const term = filters.q.replace(/[,()%*\\]/g, ' ').trim();
    if (term) query = query.ilike('shipping_name', `%${term}%`);
  }

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + pageSize - 1);

  if (error) throwSupabaseError(error, { operation: 'admin:listOrders' });

  const total = count ?? 0;
  return {
    items: (data ?? []).map((row) => {
      const record = row as unknown as AdminOrderRow & {
        customer?: { full_name: string | null; email: string | null } | null;
        items?: Array<{ id: string }> | null;
      };
      const customer = toOne(record.customer as never) as
        | { full_name: string | null; email: string | null }
        | null;
      return {
        ...record,
        subtotal: num(record.subtotal),
        delivery_fee: num(record.delivery_fee),
        total: num(record.total),
        customer_name: customer?.full_name ?? null,
        customer_email: customer?.email ?? null,
        item_count: record.items?.length ?? 0,
      };
    }),
    page,
    page_size: pageSize,
    total,
    total_pages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export interface AdminOrderDetail extends OrderDetail {
  customer: Pick<AdminCustomer, 'id' | 'full_name' | 'email' | 'phone'> | null;
}

export async function adminGetOrder(orderId: string): Promise<AdminOrderDetail> {
  const db = serviceClient();
  const order = await hydrateOrder(db, orderId);

  const { data: customer, error } = await db
    .from('profiles')
    .select('id, full_name, email, phone')
    .eq('id', order.user_id)
    .maybeSingle();

  if (error) throwSupabaseError(error, { operation: 'admin:getOrder:customer' });

  const { data: keyRows, error: keysError } = await db
    .from('digital_product_keys')
    .select('id, code, status, sold_at, product_id, product:products(name)')
    .eq('order_id', orderId);

  if (keysError) throwSupabaseError(keysError, { operation: 'admin:getOrder:keys' });

  const digitalKeys: ReleasedDigitalKey[] = (keyRows ?? []).map((row) => {
    const record = row as unknown as {
      id: string;
      code: string;
      sold_at: string | null;
      product_id: string;
      product?: { name: string } | Array<{ name: string }> | null;
    };
    const product = toOne(record.product);
    return {
      key_id: record.id,
      order_id: orderId,
      product_id: record.product_id,
      product_name: product?.name ?? 'Digital product',
      code: record.code,
      delivery_type: null,
      instructions: null,
      sold_at: record.sold_at,
    };
  });

  const hasDigital = order.product_type === 'digital' || order.product_type === 'mixed';

  return {
    ...order,
    customer: customer ?? null,
    digital_keys: digitalKeys,
    digital_keys_status: !hasDigital
      ? 'not_applicable'
      : order.payment_status !== 'paid'
        ? 'awaiting_payment'
        : digitalKeys.length > 0
          ? 'released'
          : 'unavailable',
  };
}

/**
 * Applies an admin status change and the side effects it implies:
 * marking an order paid releases its digital codes to the customer;
 * cancelling it returns stock and frees reserved codes.
 */
export async function adminUpdateOrderStatus(
  adminId: string,
  orderId: string,
  input: OrderStatusUpdateInput,
): Promise<AdminOrderDetail> {
  const db = serviceClient();

  const { data: current, error } = await db
    .from('orders')
    .select('id, status, payment_status, product_type, total')
    .eq('id', orderId)
    .maybeSingle();

  if (error) throwSupabaseError(error, { operation: 'admin:updateOrder:lookup' });
  if (!current) throw AppError.notFound('That order could not be found.');

  const patch: TablesUpdate<'orders'> = { updated_at: new Date().toISOString() };
  let releasedKeys = 0;

  if (input.status && input.status !== current.status) {
    const allowed = ORDER_STATUS_TRANSITIONS[current.status as OrderStatus];
    if (!allowed.includes(input.status as OrderStatus)) {
      throw AppError.conflict(
        `An order that is “${current.status}” cannot move to “${input.status}”.`,
      );
    }
    patch.status = input.status;

    if (input.status === 'cancelled') {
      await releaseOrderReservations(orderId);
    }
  }

  if (input.payment_status && input.payment_status !== current.payment_status) {
    patch.payment_status = input.payment_status;

    if (input.payment_status === 'paid') {
      releasedKeys = await markOrderKeysSold(orderId);
      // Paying a pending order moves it forward automatically.
      if (!patch.status && current.status === 'pending') {
        patch.status = current.product_type === 'digital' ? 'processing' : 'confirmed';
      }
    }
  }

  const { error: updateError } = await db.from('orders').update(patch).eq('id', orderId);
  if (updateError) throwSupabaseError(updateError, { operation: 'admin:updateOrder' });

  if (input.payment_status) {
    const paymentPatch: TablesUpdate<'payments'> = {
      status: input.payment_status,
      updated_at: new Date().toISOString(),
    };
    if (input.transaction_id) paymentPatch.transaction_id = input.transaction_id;
    const { error: paymentError } = await db
      .from('payments')
      .update(paymentPatch)
      .eq('order_id', orderId);
    if (paymentError) throwSupabaseError(paymentError, { operation: 'admin:updatePayment' });
  }

  if (input.status) {
    await recordAdminAction({
      adminUserId: adminId,
      action: ADMIN_ACTIONS.ORDER_STATUS_CHANGED,
      targetType: 'order',
      targetId: orderId,
      details: { from: current.status, to: input.status, note: input.note ?? null },
    });
  }
  if (input.payment_status) {
    await recordAdminAction({
      adminUserId: adminId,
      action: ADMIN_ACTIONS.ORDER_PAYMENT_STATUS_CHANGED,
      targetType: 'order',
      targetId: orderId,
      details: {
        from: current.payment_status,
        to: input.payment_status,
        released_keys: releasedKeys,
        transaction_id: input.transaction_id ?? null,
      },
    });
  }

  return adminGetOrder(orderId);
}
