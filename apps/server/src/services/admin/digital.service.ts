import type {
  DigitalKeyInventory,
  DigitalKeyStatus,
  DigitalKeysCreateInput,
  DigitalProduct,
  DigitalProductInput,
  Paginated,
} from '@estore/types';
import { ADMIN_ACTIONS } from '@estore/types';
import { AppError, chunk, unique } from '@estore/utils';
import { serviceClient } from '../../config/supabase';
import { throwSupabaseError } from '../../utils/supabaseError';
import { recordAdminAction } from '../audit.service';

export interface AdminDigitalKeyRow {
  id: string;
  product_id: string;
  product_name: string;
  /** Codes are only ever revealed inside the admin area, never to storefront users. */
  code: string;
  status: DigitalKeyStatus;
  order_id: string | null;
  sold_at: string | null;
  created_at: string;
}

export async function adminUpsertDigitalProduct(
  adminId: string,
  productId: string,
  input: DigitalProductInput,
): Promise<DigitalProduct> {
  const db = serviceClient();

  const { data: product, error: productError } = await db
    .from('products')
    .select('id, product_type')
    .eq('id', productId)
    .maybeSingle();

  if (productError) throwSupabaseError(productError, { operation: 'admin:digitalProduct:lookup' });
  if (!product) throw AppError.notFound('That product could not be found.');
  if (product.product_type !== 'digital') {
    throw AppError.badRequest('Delivery settings can only be set on digital products.');
  }

  const { data, error } = await db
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
    .single();

  if (error) throwSupabaseError(error, { operation: 'admin:digitalProduct:upsert' });

  await recordAdminAction({
    adminUserId: adminId,
    action: ADMIN_ACTIONS.DIGITAL_PRODUCT_UPSERTED,
    targetType: 'product',
    targetId: productId,
    details: { delivery_type: input.delivery_type },
  });

  return data;
}

/**
 * Adds codes to a digital product's inventory and keeps `stock_quantity` in
 * step, so the storefront's availability always matches the real key pool.
 */
export async function adminAddDigitalKeys(
  adminId: string,
  input: DigitalKeysCreateInput,
): Promise<{ added: number; skipped: number }> {
  const db = serviceClient();

  const { data: product, error: productError } = await db
    .from('products')
    .select('id, name, product_type')
    .eq('id', input.product_id)
    .maybeSingle();

  if (productError) throwSupabaseError(productError, { operation: 'admin:addKeys:lookup' });
  if (!product) throw AppError.notFound('That product could not be found.');
  if (product.product_type !== 'digital') {
    throw AppError.badRequest('Codes can only be added to digital products.');
  }

  const codes = unique(input.codes.map((code) => code.trim()).filter(Boolean));
  if (codes.length === 0) throw AppError.validation('Add at least one code.', { codes: 'Required' });

  let added = 0;
  for (const batch of chunk(codes, 100)) {
    const { data, error } = await db
      .from('digital_product_keys')
      .upsert(
        batch.map((code) => ({ product_id: input.product_id, code, status: 'available' as const })),
        { onConflict: 'code', ignoreDuplicates: true },
      )
      .select('id');

    if (error) throwSupabaseError(error, { operation: 'admin:addKeys:insert' });
    added += data?.length ?? 0;
  }

  await syncDigitalStock(input.product_id);

  await recordAdminAction({
    adminUserId: adminId,
    action: ADMIN_ACTIONS.DIGITAL_KEY_ADDED,
    targetType: 'product',
    targetId: input.product_id,
    details: { added, submitted: codes.length },
  });

  return { added, skipped: codes.length - added };
}

/** Recomputes a digital product's stock from its available key count. */
export async function syncDigitalStock(productId: string): Promise<number> {
  const db = serviceClient();
  const { count, error } = await db
    .from('digital_product_keys')
    .select('id', { count: 'exact', head: true })
    .eq('product_id', productId)
    .eq('status', 'available');

  if (error) throwSupabaseError(error, { operation: 'admin:syncDigitalStock' });

  const available = count ?? 0;
  const { error: updateError } = await db
    .from('products')
    .update({ stock_quantity: available, updated_at: new Date().toISOString() })
    .eq('id', productId);

  if (updateError) throwSupabaseError(updateError, { operation: 'admin:syncDigitalStock:update' });
  return available;
}

export async function adminListDigitalKeys(filters: {
  product_id?: string;
  status?: DigitalKeyStatus;
  q?: string;
  page?: number;
  page_size?: number;
}): Promise<Paginated<AdminDigitalKeyRow>> {
  const db = serviceClient();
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
    const term = filters.q.replace(/[,()%*\\]/g, ' ').trim();
    if (term) query = query.ilike('code', `%${term}%`);
  }

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(from, from + pageSize - 1);

  if (error) throwSupabaseError(error, { operation: 'admin:listKeys' });

  const total = count ?? 0;
  return {
    items: (data ?? []).map((row) => {
      const record = row as unknown as AdminDigitalKeyRow & {
        product?: { name: string } | Array<{ name: string }> | null;
      };
      const product = Array.isArray(record.product) ? record.product[0] : record.product;
      return {
        id: record.id,
        product_id: record.product_id,
        product_name: product?.name ?? '—',
        code: record.code,
        status: record.status,
        order_id: record.order_id,
        sold_at: record.sold_at,
        created_at: record.created_at,
      };
    }),
    page,
    page_size: pageSize,
    total,
    total_pages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

/** Disable takes a code out of circulation; enable puts an unsold one back. */
export async function adminSetKeyStatus(
  adminId: string,
  keyId: string,
  status: 'available' | 'disabled',
): Promise<AdminDigitalKeyRow> {
  const db = serviceClient();

  const { data: current, error: currentError } = await db
    .from('digital_product_keys')
    .select('id, product_id, status')
    .eq('id', keyId)
    .maybeSingle();

  if (currentError) throwSupabaseError(currentError, { operation: 'admin:setKeyStatus:lookup' });
  if (!current) throw AppError.notFound('That code could not be found.');

  if (current.status === 'sold' || current.status === 'reserved') {
    throw AppError.conflict(
      'This code is attached to an order, so it cannot be changed. Cancel the order first if this was a mistake.',
    );
  }

  const { error } = await db
    .from('digital_product_keys')
    .update({ status })
    .eq('id', keyId)
    .in('status', ['available', 'disabled']);

  if (error) throwSupabaseError(error, { operation: 'admin:setKeyStatus' });
  await syncDigitalStock(current.product_id);

  await recordAdminAction({
    adminUserId: adminId,
    action: status === 'disabled' ? ADMIN_ACTIONS.DIGITAL_KEY_DISABLED : ADMIN_ACTIONS.DIGITAL_KEY_ENABLED,
    targetType: 'digital_key',
    targetId: keyId,
    details: { product_id: current.product_id },
  });

  const result = await adminListDigitalKeys({ product_id: current.product_id, page_size: 1 });
  const updated = result.items.find((item) => item.id === keyId);
  if (!updated) throw AppError.notFound('That code could not be found.');
  return updated;
}

/** Per-product key counts used by the Digital Products dashboard. */
export async function adminDigitalInventory(): Promise<DigitalKeyInventory[]> {
  const db = serviceClient();

  const [{ data: products, error: productsError }, { data: keys, error: keysError }] =
    await Promise.all([
      db.from('products').select('id, name, sku').eq('product_type', 'digital').order('name'),
      db.from('digital_product_keys').select('product_id, status'),
    ]);

  if (productsError) throwSupabaseError(productsError, { operation: 'admin:inventory:products' });
  if (keysError) throwSupabaseError(keysError, { operation: 'admin:inventory:keys' });

  const buckets = new Map<string, DigitalKeyInventory>();
  for (const product of products ?? []) {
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

  for (const key of keys ?? []) {
    const bucket = buckets.get(key.product_id);
    if (!bucket) continue;
    bucket[key.status] += 1;
  }

  return [...buckets.values()];
}
