import type {
  Paginated,
  ProductCreateInput,
  ProductImage,
  ProductImageInput,
  ProductQueryInput,
  ProductUpdateInput,
  ProductWithRelations,
  TablesUpdate,
} from '@estore/types';
import { ADMIN_ACTIONS } from '@estore/types';
import { AppError, slugify } from '@estore/utils';
import { serviceClient } from '../../config/supabase';
import { PRODUCT_SELECT, mapProduct, type RawProductRow } from '../mappers';
import { throwSupabaseError } from '../../utils/supabaseError';
import { recordAdminAction } from '../audit.service';

/** Ensures the generated slug does not collide with an existing product. */
async function ensureUniqueSlug(base: string, ignoreId?: string): Promise<string> {
  const db = serviceClient();
  const root = slugify(base) || 'product';

  for (let suffix = 0; suffix < 50; suffix += 1) {
    const candidate = suffix === 0 ? root : `${root}-${suffix + 1}`;
    let query = db.from('products').select('id').eq('slug', candidate).limit(1);
    if (ignoreId) query = query.neq('id', ignoreId);
    const { data, error } = await query;
    if (error) throwSupabaseError(error, { operation: 'admin:ensureUniqueSlug' });
    if (!data || data.length === 0) return candidate;
  }
  return `${root}-${Date.now()}`;
}

export async function adminListProducts(
  filters: Partial<ProductQueryInput> & { status?: 'active' | 'inactive' },
): Promise<Paginated<ProductWithRelations>> {
  const db = serviceClient();
  const page = filters.page ?? 1;
  const pageSize = filters.page_size ?? 24;
  const from = (page - 1) * pageSize;

  let query = db.from('products').select(PRODUCT_SELECT, { count: 'exact' });

  if (filters.status === 'active') query = query.eq('is_active', true);
  if (filters.status === 'inactive') query = query.eq('is_active', false);
  if (filters.type) query = query.eq('product_type', filters.type);
  if (filters.featured !== undefined) query = query.eq('is_featured', filters.featured);
  if (filters.category) query = query.eq('category_id', filters.category);
  if (filters.in_stock === true) query = query.gt('stock_quantity', 0);
  if (filters.in_stock === false) query = query.eq('stock_quantity', 0);

  if (filters.q) {
    const term = filters.q.replace(/[,()%*\\]/g, ' ').trim();
    if (term) {
      const pattern = `%${term}%`;
      query = query.or([`name.ilike.${pattern}`, `sku.ilike.${pattern}`, `brand.ilike.${pattern}`].join(','));
    }
  }

  const { data, error, count } = await query
    .order('updated_at', { ascending: false })
    .range(from, from + pageSize - 1);

  if (error) throwSupabaseError(error, { operation: 'admin:listProducts' });

  const total = count ?? 0;
  return {
    items: (data ?? []).map((row) => mapProduct(row as unknown as RawProductRow)),
    page,
    page_size: pageSize,
    total,
    total_pages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function adminGetProduct(productId: string): Promise<ProductWithRelations> {
  const { data, error } = await serviceClient()
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('id', productId)
    .maybeSingle();

  if (error) throwSupabaseError(error, { operation: 'admin:getProduct' });
  if (!data) throw AppError.notFound('That product could not be found.');
  return mapProduct(data as unknown as RawProductRow);
}

export async function adminCreateProduct(
  adminId: string,
  input: ProductCreateInput,
): Promise<ProductWithRelations> {
  const db = serviceClient();
  const slug = await ensureUniqueSlug(input.slug ?? input.name);

  if (input.product_type === 'digital' && !input.digital) {
    throw AppError.validation('Digital products need delivery details.', {
      'digital.delivery_type': 'Choose how this product is delivered.',
    });
  }

  const { data, error } = await db
    .from('products')
    .insert({
      category_id: input.category_id,
      name: input.name,
      slug,
      short_description: input.short_description ?? null,
      description: input.description ?? null,
      price: input.price,
      currency: input.currency ?? 'SAR',
      product_type: input.product_type,
      stock_quantity: input.stock_quantity,
      brand: input.brand ?? null,
      sku: input.sku,
      is_active: input.is_active ?? true,
      is_featured: input.is_featured ?? false,
    })
    .select('id')
    .single();

  if (error) throwSupabaseError(error, { operation: 'admin:createProduct' });

  if (input.product_type === 'digital' && input.digital) {
    const { error: digitalError } = await db.from('digital_products').upsert(
      {
        product_id: data.id,
        delivery_type: input.digital.delivery_type,
        instructions: input.digital.instructions ?? null,
      },
      { onConflict: 'product_id' },
    );
    if (digitalError) throwSupabaseError(digitalError, { operation: 'admin:createDigitalProduct' });
  }

  await recordAdminAction({
    adminUserId: adminId,
    action: ADMIN_ACTIONS.PRODUCT_CREATED,
    targetType: 'product',
    targetId: data.id,
    details: { name: input.name, sku: input.sku, price: input.price },
  });

  return adminGetProduct(data.id);
}

export async function adminUpdateProduct(
  adminId: string,
  productId: string,
  input: ProductUpdateInput,
): Promise<ProductWithRelations> {
  const db = serviceClient();
  const current = await adminGetProduct(productId);

  const patch: TablesUpdate<'products'> = { updated_at: new Date().toISOString() };
  if (input.category_id !== undefined) patch.category_id = input.category_id;
  if (input.name !== undefined) patch.name = input.name;
  if (input.slug !== undefined) patch.slug = await ensureUniqueSlug(input.slug, productId);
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
  if (error) throwSupabaseError(error, { operation: 'admin:updateProduct' });

  const nextType = input.product_type ?? current.product_type;
  if (nextType === 'digital' && input.digital) {
    const { error: digitalError } = await db.from('digital_products').upsert(
      {
        product_id: productId,
        delivery_type: input.digital.delivery_type,
        instructions: input.digital.instructions ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'product_id' },
    );
    if (digitalError) throwSupabaseError(digitalError, { operation: 'admin:updateDigitalProduct' });
  }

  const action =
    input.is_active === true && !current.is_active
      ? ADMIN_ACTIONS.PRODUCT_ACTIVATED
      : input.is_active === false && current.is_active
        ? ADMIN_ACTIONS.PRODUCT_DEACTIVATED
        : ADMIN_ACTIONS.PRODUCT_UPDATED;

  await recordAdminAction({
    adminUserId: adminId,
    action,
    targetType: 'product',
    targetId: productId,
    details: { changed: Object.keys(patch).filter((key) => key !== 'updated_at') },
  });

  return adminGetProduct(productId);
}

/**
 * Hard delete. Refuses when the product is referenced by past orders — history
 * must stay intact; deactivating is the correct way to hide a product.
 */
export async function adminDeleteProduct(adminId: string, productId: string): Promise<void> {
  const db = serviceClient();
  const product = await adminGetProduct(productId);

  const { count, error: refError } = await db
    .from('order_items')
    .select('id', { count: 'exact', head: true })
    .eq('product_id', productId);

  if (refError) throwSupabaseError(refError, { operation: 'admin:deleteProduct:refs' });
  if ((count ?? 0) > 0) {
    throw AppError.conflict(
      'This product appears in existing orders, so it cannot be deleted. Deactivate it instead to remove it from the storefront.',
    );
  }

  const { count: keyCount, error: keyError } = await db
    .from('digital_product_keys')
    .select('id', { count: 'exact', head: true })
    .eq('product_id', productId)
    .neq('status', 'available');

  if (keyError) throwSupabaseError(keyError, { operation: 'admin:deleteProduct:keys' });
  if ((keyCount ?? 0) > 0) {
    throw AppError.conflict(
      'This product has sold or reserved codes attached, so it cannot be deleted. Deactivate it instead.',
    );
  }

  await db.from('digital_product_keys').delete().eq('product_id', productId).eq('status', 'available');
  await db.from('product_images').delete().eq('product_id', productId);
  await db.from('digital_products').delete().eq('product_id', productId);
  await db.from('cart_items').delete().eq('product_id', productId);

  const { error } = await db.from('products').delete().eq('id', productId);
  if (error) throwSupabaseError(error, { operation: 'admin:deleteProduct' });

  await recordAdminAction({
    adminUserId: adminId,
    action: ADMIN_ACTIONS.PRODUCT_DELETED,
    targetType: 'product',
    targetId: productId,
    details: { name: product.name, sku: product.sku },
  });
}

export async function adminAddProductImage(
  adminId: string,
  productId: string,
  input: ProductImageInput,
): Promise<ProductImage> {
  const db = serviceClient();

  if (input.is_primary) {
    await db.from('product_images').update({ is_primary: false }).eq('product_id', productId);
  }

  const { data, error } = await db
    .from('product_images')
    .insert({
      product_id: productId,
      image_url: input.image_url,
      alt_text: input.alt_text ?? null,
      display_order: input.display_order ?? 0,
      is_primary: input.is_primary ?? false,
    })
    .select('*')
    .single();

  if (error) throwSupabaseError(error, { operation: 'admin:addProductImage' });

  await recordAdminAction({
    adminUserId: adminId,
    action: ADMIN_ACTIONS.PRODUCT_IMAGE_ADDED,
    targetType: 'product',
    targetId: productId,
    details: { image_url: input.image_url },
  });

  return data;
}

export async function adminDeleteProductImage(
  adminId: string,
  productId: string,
  imageId: string,
): Promise<void> {
  const { error } = await serviceClient()
    .from('product_images')
    .delete()
    .eq('id', imageId)
    .eq('product_id', productId);

  if (error) throwSupabaseError(error, { operation: 'admin:deleteProductImage' });

  await recordAdminAction({
    adminUserId: adminId,
    action: ADMIN_ACTIONS.PRODUCT_IMAGE_DELETED,
    targetType: 'product',
    targetId: productId,
    details: { image_id: imageId },
  });
}
