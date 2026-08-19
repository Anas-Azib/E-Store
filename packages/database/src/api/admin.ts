import type {
  AdminActionRow,
  AdminCustomer,
  AdminDashboardStats,
  AdminOrderRow,
  Category,
  CategoryCreateInput,
  CategoryUpdateInput,
  DigitalKeyInventory,
  DigitalKeyStatus,
  DigitalProduct,
  DigitalProductInput,
  OrderDetail,
  OrderStatus,
  Paginated,
  PaymentStatus,
  ProductCreateInput,
  ProductImage,
  ProductImageInput,
  ProductUpdateInput,
  ProductWithRelations,
  TablesUpdate,
} from '@estore/types';
import { DEFAULT_CURRENCY } from '@estore/types';
import { AppError, round2, slugify } from '@estore/utils';
import type { TypedSupabaseClient } from '../client';
import { toAppError, unwrap, unwrapList } from './errors';
import { invalidateCategoryCache } from './catalog';
import { getOrderDetail } from './orders';
import { num, paginate, sanitizeTerm, toOne } from './shared';

/**
 * Administrator operations.
 *
 * Straightforward edits go directly to the tables — the "administrators write"
 * RLS policies gate them, and a trigger records the audit entry so a client
 * cannot skip it. Anything with side effects (order transitions, key issuing,
 * deletions) goes through a SECURITY DEFINER function instead.
 */

/* ------------------------------------------------------------- categories */

export interface AdminCategoryRow extends Category {
  product_count: number;
}

export async function adminListCategories(
  db: TypedSupabaseClient,
): Promise<AdminCategoryRow[]> {
  const [categories, products] = await Promise.all([
    db.from('categories').select('*').order('name', { ascending: true }),
    db.from('products').select('category_id'),
  ]);

  const rows = unwrapList(categories, 'admin:categories');
  const counts = new Map<string, number>();
  for (const row of unwrapList(products, 'admin:categoryCounts')) {
    counts.set(row.category_id, (counts.get(row.category_id) ?? 0) + 1);
  }

  return rows.map((category) => ({
    ...category,
    product_count: counts.get(category.id) ?? 0,
  }));
}

async function uniqueSlug(
  db: TypedSupabaseClient,
  table: 'products' | 'categories',
  base: string,
  ignoreId?: string,
): Promise<string> {
  const root = slugify(base) || table.slice(0, -1);

  for (let suffix = 0; suffix < 50; suffix += 1) {
    const candidate = suffix === 0 ? root : `${root}-${suffix + 1}`;
    let query = db.from(table).select('id').eq('slug', candidate).limit(1);
    if (ignoreId) query = query.neq('id', ignoreId);
    const { data, error } = await query;
    if (error) throw toAppError(error, 'admin:uniqueSlug');
    if (!data || data.length === 0) return candidate;
  }
  return `${root}-${Date.now()}`;
}

export async function adminCreateCategory(
  db: TypedSupabaseClient,
  input: CategoryCreateInput,
): Promise<Category> {
  const slug = await uniqueSlug(db, 'categories', input.slug ?? input.name);
  const category = unwrap(
    await db
      .from('categories')
      .insert({
        name: input.name,
        slug,
        description: input.description ?? null,
        image_url: input.image_url ?? null,
        is_active: input.is_active ?? true,
      })
      .select('*')
      .maybeSingle(),
    'admin:createCategory',
  );
  invalidateCategoryCache();
  return category;
}

export async function adminUpdateCategory(
  db: TypedSupabaseClient,
  categoryId: string,
  input: CategoryUpdateInput,
): Promise<Category> {
  const patch: TablesUpdate<'categories'> = { updated_at: new Date().toISOString() };
  if (input.name !== undefined) patch.name = input.name;
  if (input.slug !== undefined) patch.slug = await uniqueSlug(db, 'categories', input.slug, categoryId);
  if (input.description !== undefined) patch.description = input.description ?? null;
  if (input.image_url !== undefined) patch.image_url = input.image_url ?? null;
  if (input.is_active !== undefined) patch.is_active = input.is_active;

  const category = unwrap(
    await db.from('categories').update(patch).eq('id', categoryId).select('*').maybeSingle(),
    'admin:updateCategory',
  );
  invalidateCategoryCache();
  return category;
}

export async function adminDeleteCategory(
  db: TypedSupabaseClient,
  categoryId: string,
): Promise<void> {
  const { error } = await db.rpc('admin_delete_category', { p_category_id: categoryId });
  if (error) throw toAppError(error, 'admin:deleteCategory');
  invalidateCategoryCache();
}

/* --------------------------------------------------------------- products */

export async function adminCreateProduct(
  db: TypedSupabaseClient,
  input: ProductCreateInput,
): Promise<string> {
  if (input.product_type === 'digital' && !input.digital) {
    throw AppError.validation('Digital products need delivery details.', {
      'digital.delivery_type': 'Choose how this product is delivered.',
    });
  }

  const slug = await uniqueSlug(db, 'products', input.slug ?? input.name);
  const product = unwrap<{ id: string }>(
    await db
      .from('products')
      .insert({
        category_id: input.category_id,
        name: input.name,
        slug,
        short_description: input.short_description ?? null,
        description: input.description ?? null,
        price: input.price,
        currency: input.currency ?? DEFAULT_CURRENCY,
        product_type: input.product_type,
        stock_quantity: input.stock_quantity,
        brand: input.brand ?? null,
        sku: input.sku,
        is_active: input.is_active ?? true,
        is_featured: input.is_featured ?? false,
      })
      .select('id')
      .maybeSingle(),
    'admin:createProduct',
  );

  if (input.product_type === 'digital' && input.digital) {
    await adminSetDigitalDelivery(db, product.id, input.digital);
  }
  return product.id;
}

export async function adminUpdateProduct(
  db: TypedSupabaseClient,
  productId: string,
  input: ProductUpdateInput,
): Promise<void> {
  const patch: TablesUpdate<'products'> = { updated_at: new Date().toISOString() };
  if (input.category_id !== undefined) patch.category_id = input.category_id;
  if (input.name !== undefined) patch.name = input.name;
  if (input.slug !== undefined) patch.slug = await uniqueSlug(db, 'products', input.slug, productId);
  if (input.short_description !== undefined) patch.short_description = input.short_description ?? null;
  if (input.description !== undefined) patch.description = input.description ?? null;
  if (input.price !== undefined) patch.price = input.price;
  if (input.currency !== undefined) patch.currency = input.currency;
  if (input.product_type !== undefined) patch.product_type = input.product_type;
  if (input.stock_quantity !== undefined) patch.stock_quantity = input.stock_quantity;
  if (input.brand !== undefined) patch.brand = input.brand ?? null;
  if (input.sku !== undefined) patch.sku = input.sku;
  if (input.is_active !== undefined) patch.is_active = input.is_active;
  if (input.is_featured !== undefined) patch.is_featured = input.is_featured;

  const { error } = await db.from('products').update(patch).eq('id', productId);
  if (error) throw toAppError(error, 'admin:updateProduct');

  if (input.digital) await adminSetDigitalDelivery(db, productId, input.digital);
}

export async function adminDeleteProduct(
  db: TypedSupabaseClient,
  productId: string,
): Promise<void> {
  const { error } = await db.rpc('admin_delete_product', { p_product_id: productId });
  if (error) throw toAppError(error, 'admin:deleteProduct');
}

export async function adminAddProductImage(
  db: TypedSupabaseClient,
  productId: string,
  input: ProductImageInput,
): Promise<ProductImage> {
  if (input.is_primary) {
    await db.from('product_images').update({ is_primary: false }).eq('product_id', productId);
  }
  return unwrap(
    await db
      .from('product_images')
      .insert({
        product_id: productId,
        image_url: input.image_url,
        alt_text: input.alt_text ?? null,
        display_order: input.display_order ?? 0,
        is_primary: input.is_primary ?? false,
      })
      .select('*')
      .maybeSingle(),
    'admin:addImage',
  );
}

export async function adminDeleteProductImage(
  db: TypedSupabaseClient,
  imageId: string,
): Promise<void> {
  const { error } = await db.from('product_images').delete().eq('id', imageId);
  if (error) throw toAppError(error, 'admin:deleteImage');
}

/* ---------------------------------------------------------------- digital */

export async function adminSetDigitalDelivery(
  db: TypedSupabaseClient,
  productId: string,
  input: DigitalProductInput,
): Promise<DigitalProduct> {
  return unwrap(
    await db
      .from('digital_products')
      .upsert(
        {
          product_id: productId,
          delivery_type: input.delivery_type,
          instructions: input.instructions ?? null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'product_id' },
      )
      .select('*')
      .maybeSingle(),
    'admin:digitalDelivery',
  );
}

export async function adminAddDigitalKeys(
  db: TypedSupabaseClient,
  productId: string,
  codes: string[],
): Promise<{ added: number; skipped: number }> {
  const { data, error } = await db.rpc('admin_add_digital_keys', {
    p_product_id: productId,
    p_codes: codes,
  });
  if (error) throw toAppError(error, 'admin:addKeys');
  return data ?? { added: 0, skipped: 0 };
}

export async function adminSetKeyStatus(
  db: TypedSupabaseClient,
  keyId: string,
  status: 'available' | 'disabled',
): Promise<void> {
  const { error } = await db.rpc('admin_set_key_status', { p_key_id: keyId, p_status: status });
  if (error) throw toAppError(error, 'admin:setKeyStatus');
}

export interface AdminDigitalKeyRow {
  id: string;
  product_id: string;
  product_name: string;
  code: string;
  status: DigitalKeyStatus;
  order_id: string | null;
  sold_at: string | null;
  created_at: string;
}

export async function adminListKeys(
  db: TypedSupabaseClient,
  filters: {
    product_id?: string;
    status?: DigitalKeyStatus;
    q?: string;
    page?: number;
    page_size?: number;
  } = {},
): Promise<Paginated<AdminDigitalKeyRow>> {
  const page = filters.page ?? 1;
  const pageSize = filters.page_size ?? 50;
  const from = (page - 1) * pageSize;

  let query = db
    .from('digital_product_keys')
    .select('id, product_id, code, status, order_id, sold_at, created_at, product:products(name)', {
      count: 'exact',
    });

  if (filters.product_id) query = query.eq('product_id', filters.product_id);
  if (filters.status) query = query.eq('status', filters.status);
  if (filters.q) {
    const term = sanitizeTerm(filters.q);
    if (term) query = query.ilike('code', `%${term}%`);
  }

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + pageSize - 1);

  if (error) throw toAppError(error, 'admin:listKeys');

  const items = (data ?? []).map((row) => {
    const record = row as unknown as AdminDigitalKeyRow & {
      product?: { name: string } | Array<{ name: string }> | null;
    };
    return {
      id: record.id,
      product_id: record.product_id,
      product_name: toOne(record.product)?.name ?? '—',
      code: record.code,
      status: record.status,
      order_id: record.order_id,
      sold_at: record.sold_at,
      created_at: record.created_at,
    };
  });

  return paginate(items, page, pageSize, count ?? 0);
}

export async function adminDigitalInventory(
  db: TypedSupabaseClient,
): Promise<DigitalKeyInventory[]> {
  const [products, keys] = await Promise.all([
    db.from('products').select('id, name, sku').eq('product_type', 'digital').order('name'),
    db.from('digital_product_keys').select('product_id, status'),
  ]);

  const buckets = new Map<string, DigitalKeyInventory>();
  for (const product of unwrapList(products, 'admin:inventory')) {
    buckets.set(product.id, {
      product_id: product.id,
      product_name: product.name,
      sku: product.sku,
      available: 0,
      reserved: 0,
      sold: 0,
      disabled: 0,
    });
  }
  for (const key of unwrapList(keys, 'admin:inventoryKeys')) {
    const bucket = buckets.get(key.product_id);
    if (bucket) bucket[key.status] += 1;
  }
  return [...buckets.values()];
}

/* ----------------------------------------------------------------- orders */

export async function adminListOrders(
  db: TypedSupabaseClient,
  filters: {
    status?: OrderStatus;
    payment_status?: PaymentStatus;
    q?: string;
    page?: number;
    page_size?: number;
  } = {},
): Promise<Paginated<AdminOrderRow>> {
  const page = filters.page ?? 1;
  const pageSize = filters.page_size ?? 25;
  const from = (page - 1) * pageSize;

  let query = db
    .from('orders')
    .select('*, customer:profiles(full_name, email), items:order_items(id)', { count: 'exact' });

  if (filters.status) query = query.eq('status', filters.status);
  if (filters.payment_status) query = query.eq('payment_status', filters.payment_status);
  if (filters.q) {
    const term = sanitizeTerm(filters.q);
    if (term) query = query.ilike('shipping_name', `%${term}%`);
  }

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + pageSize - 1);

  if (error) throw toAppError(error, 'admin:listOrders');

  const items = (data ?? []).map((row) => {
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
  });

  return paginate(items, page, pageSize, count ?? 0);
}

export interface AdminOrderDetail extends OrderDetail {
  customer: Pick<AdminCustomer, 'id' | 'full_name' | 'email' | 'phone'> | null;
}

export async function adminGetOrder(
  db: TypedSupabaseClient,
  orderId: string,
): Promise<AdminOrderDetail> {
  const order = await getOrderDetail(db, orderId);

  const { data: customer } = await db
    .from('profiles')
    .select('id, full_name, email, phone')
    .eq('id', order.user_id)
    .maybeSingle();

  // Administrators can see every key on the order, reserved ones included.
  const { data: keyRows } = await db
    .from('digital_product_keys')
    .select('id, code, status, sold_at, product_id, product:products(name)')
    .eq('order_id', orderId);

  const digitalKeys = ((keyRows ?? []) as unknown as Array<{
    id: string;
    code: string;
    sold_at: string | null;
    product_id: string;
    product?: { name: string } | Array<{ name: string }> | null;
  }>).map((row) => ({
    key_id: row.id,
    order_id: orderId,
    product_id: row.product_id,
    product_name: toOne(row.product)?.name ?? 'Digital product',
    code: row.code,
    delivery_type: null,
    instructions: null,
    sold_at: row.sold_at,
  }));

  return { ...order, customer: customer ?? null, digital_keys: digitalKeys };
}

export async function adminUpdateOrder(
  db: TypedSupabaseClient,
  orderId: string,
  input: {
    status?: OrderStatus;
    payment_status?: PaymentStatus;
    transaction_id?: string;
    note?: string;
  },
): Promise<void> {
  const { error } = await db.rpc('admin_update_order', {
    p_order_id: orderId,
    p_status: input.status ?? null,
    p_payment_status: input.payment_status ?? null,
    p_transaction_id: input.transaction_id ?? null,
    p_note: input.note ?? null,
  });
  if (error) throw toAppError(error, 'admin:updateOrder');
}

/* -------------------------------------------------------- customers + log */

export async function adminListCustomers(
  db: TypedSupabaseClient,
  filters: { q?: string; page?: number; page_size?: number } = {},
): Promise<Paginated<AdminCustomer>> {
  const page = filters.page ?? 1;
  const pageSize = filters.page_size ?? 25;
  const from = (page - 1) * pageSize;

  let query = db.from('profiles').select('id, full_name, email, phone, created_at', {
    count: 'exact',
  });

  if (filters.q) {
    const term = sanitizeTerm(filters.q);
    if (term) query = query.or([`full_name.ilike.%${term}%`, `email.ilike.%${term}%`].join(','));
  }

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + pageSize - 1);

  if (error) throw toAppError(error, 'admin:listCustomers');

  const ids = (data ?? []).map((row) => row.id);
  const [orders, admins] = await Promise.all([
    ids.length ? db.from('orders').select('user_id, total, payment_status').in('user_id', ids) : null,
    ids.length ? db.from('admin_users').select('user_id').in('user_id', ids) : null,
  ]);

  const stats = new Map<string, { count: number; total: number }>();
  for (const row of orders?.data ?? []) {
    const entry = stats.get(row.user_id) ?? { count: 0, total: 0 };
    entry.count += 1;
    if (row.payment_status === 'paid') entry.total += num(row.total);
    stats.set(row.user_id, entry);
  }
  const adminIds = new Set((admins?.data ?? []).map((row) => row.user_id));

  const items = (data ?? []).map((row) => ({
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    phone: row.phone,
    created_at: row.created_at,
    order_count: stats.get(row.id)?.count ?? 0,
    total_spent: round2(stats.get(row.id)?.total ?? 0),
    is_admin: adminIds.has(row.id),
  }));

  return paginate(items, page, pageSize, count ?? 0);
}

export async function adminListActions(
  db: TypedSupabaseClient,
  filters: { action?: string; page?: number; page_size?: number } = {},
): Promise<Paginated<AdminActionRow>> {
  const page = filters.page ?? 1;
  const pageSize = filters.page_size ?? 40;
  const from = (page - 1) * pageSize;

  let query = db
    .from('admin_actions')
    .select('*, admin:admin_users(profile:profiles(full_name, email))', { count: 'exact' });

  if (filters.action) query = query.eq('action', filters.action);

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + pageSize - 1);

  if (error) throw toAppError(error, 'admin:listActions');

  const items = (data ?? []).map((row) => {
    const record = row as unknown as AdminActionRow & {
      admin?: { profile?: { full_name: string | null; email: string | null } | null } | null;
    };
    const admin = toOne(record.admin as never) as
      | { profile?: { full_name: string | null; email: string | null } | null }
      | null;
    const profile = toOne(admin?.profile as never) as
      | { full_name: string | null; email: string | null }
      | null;
    return {
      ...record,
      admin_name: profile?.full_name ?? null,
      admin_email: profile?.email ?? null,
    };
  });

  return paginate(items, page, pageSize, count ?? 0);
}

/* ------------------------------------------------------------- dashboard */

const LOW_STOCK_THRESHOLD = 5;

export async function adminDashboardStats(
  db: TypedSupabaseClient,
): Promise<AdminDashboardStats> {
  const [ordersResult, productsResult, keysResult, customersResult] = await Promise.all([
    db
      .from('orders')
      .select('id, total, status, payment_status, created_at, customer:profiles(full_name, email)')
      .order('created_at', { ascending: false })
      .limit(500),
    db.from('products').select('id, name, sku, is_active, stock_quantity'),
    db.from('digital_product_keys').select('status'),
    db.from('profiles').select('id', { count: 'exact', head: true }),
  ]);

  const orders = unwrapList(ordersResult, 'admin:statsOrders');
  const products = unwrapList(productsResult, 'admin:statsProducts');
  const keys = unwrapList(keysResult, 'admin:statsKeys');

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
    low_stock: products
      .filter((p) => p.is_active && p.stock_quantity <= LOW_STOCK_THRESHOLD)
      .sort((a, b) => a.stock_quantity - b.stock_quantity)
      .slice(0, 8)
      .map((p) => ({ id: p.id, name: p.name, sku: p.sku, stock_quantity: p.stock_quantity })),
    recent_orders: orders.slice(0, 6).map((order) => {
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
    }),
  };
}

export async function adminGetProduct(
  db: TypedSupabaseClient,
  productId: string,
): Promise<ProductWithRelations> {
  const { getProductById } = await import('./catalog');
  return getProductById(db, productId);
}
