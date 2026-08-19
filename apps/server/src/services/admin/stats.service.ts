import type { AdminDashboardStats } from '@estore/types';
import { DEFAULT_CURRENCY } from '@estore/types';
import { round2 } from '@estore/utils';
import { serviceClient } from '../../config/supabase';
import { num, toOne } from '../mappers';
import { throwSupabaseError } from '../../utils/supabaseError';

const LOW_STOCK_THRESHOLD = 5;

export async function adminDashboardStats(): Promise<AdminDashboardStats> {
  const db = serviceClient();

  const [ordersResult, productsResult, keysResult, customersResult] = await Promise.all([
    db
      .from('orders')
      .select('id, total, status, payment_status, created_at, user_id, customer:profiles(full_name, email)')
      .order('created_at', { ascending: false })
      .limit(500),
    db.from('products').select('id, name, sku, is_active, stock_quantity'),
    db.from('digital_product_keys').select('status'),
    db.from('profiles').select('id', { count: 'exact', head: true }),
  ]);

  if (ordersResult.error) throwSupabaseError(ordersResult.error, { operation: 'admin:stats:orders' });
  if (productsResult.error) throwSupabaseError(productsResult.error, { operation: 'admin:stats:products' });
  if (keysResult.error) throwSupabaseError(keysResult.error, { operation: 'admin:stats:keys' });
  if (customersResult.error) throwSupabaseError(customersResult.error, { operation: 'admin:stats:customers' });

  const orders = ordersResult.data ?? [];
  const products = productsResult.data ?? [];
  const keys = keysResult.data ?? [];

  const ordersByStatus: Record<string, number> = {};
  let revenueTotal = 0;
  let revenuePaid = 0;

  for (const order of orders) {
    ordersByStatus[order.status] = (ordersByStatus[order.status] ?? 0) + 1;
    const total = num(order.total);
    if (order.status !== 'cancelled') revenueTotal += total;
    if (order.payment_status === 'paid') revenuePaid += total;
  }

  const keyCounts = { available: 0, reserved: 0, sold: 0, disabled: 0 };
  for (const key of keys) keyCounts[key.status] += 1;

  const lowStock = products
    .filter((product) => product.is_active && product.stock_quantity <= LOW_STOCK_THRESHOLD)
    .sort((a, b) => a.stock_quantity - b.stock_quantity)
    .slice(0, 8)
    .map((product) => ({
      id: product.id,
      name: product.name,
      sku: product.sku,
      stock_quantity: product.stock_quantity,
    }));

  const recentOrders = orders.slice(0, 6).map((order) => {
    const customer = toOne(
      (order as unknown as { customer?: { full_name: string | null; email: string | null } | null })
        .customer as never,
    ) as { full_name: string | null; email: string | null } | null;
    return {
      id: order.id,
      total: num(order.total),
      status: order.status,
      payment_status: order.payment_status,
      created_at: order.created_at,
      customer_name: customer?.full_name ?? null,
      customer_email: customer?.email ?? null,
    };
  });

  return {
    revenue_total: round2(revenueTotal),
    revenue_paid: round2(revenuePaid),
    currency: DEFAULT_CURRENCY,
    orders_total: orders.length,
    orders_by_status: ordersByStatus,
    products_total: products.length,
    products_active: products.filter((product) => product.is_active).length,
    products_out_of_stock: products.filter((product) => product.stock_quantity <= 0).length,
    customers_total: customersResult.count ?? 0,
    digital_keys_available: keyCounts.available,
    digital_keys_sold: keyCounts.sold,
    digital_keys_reserved: keyCounts.reserved,
    low_stock: lowStock,
    recent_orders: recentOrders,
  };
}
