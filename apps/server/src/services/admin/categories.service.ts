import type {
  Category,
  CategoryCreateInput,
  CategoryUpdateInput,
  TablesUpdate,
} from '@estore/types';
import { ADMIN_ACTIONS } from '@estore/types';
import { AppError, slugify } from '@estore/utils';
import { serviceClient } from '../../config/supabase';
import { invalidateCategoryCache } from '../catalog.service';
import { throwSupabaseError } from '../../utils/supabaseError';
import { recordAdminAction } from '../audit.service';

export interface AdminCategoryRow extends Category {
  product_count: number;
}

export async function adminListCategories(): Promise<AdminCategoryRow[]> {
  const db = serviceClient();

  const [{ data: categories, error }, { data: products, error: productsError }] = await Promise.all([
    db.from('categories').select('*').order('name', { ascending: true }),
    db.from('products').select('category_id'),
  ]);

  if (error) throwSupabaseError(error, { operation: 'admin:listCategories' });
  if (productsError) throwSupabaseError(productsError, { operation: 'admin:listCategories:counts' });

  const counts = new Map<string, number>();
  for (const row of products ?? []) {
    counts.set(row.category_id, (counts.get(row.category_id) ?? 0) + 1);
  }

  return (categories ?? []).map((category) => ({
    ...category,
    product_count: counts.get(category.id) ?? 0,
  }));
}

async function ensureUniqueSlug(base: string, ignoreId?: string): Promise<string> {
  const db = serviceClient();
  const root = slugify(base) || 'category';

  for (let suffix = 0; suffix < 50; suffix += 1) {
    const candidate = suffix === 0 ? root : `${root}-${suffix + 1}`;
    let query = db.from('categories').select('id').eq('slug', candidate).limit(1);
    if (ignoreId) query = query.neq('id', ignoreId);
    const { data, error } = await query;
    if (error) throwSupabaseError(error, { operation: 'admin:categorySlug' });
    if (!data || data.length === 0) return candidate;
  }
  return `${root}-${Date.now()}`;
}

export async function adminCreateCategory(
  adminId: string,
  input: CategoryCreateInput,
): Promise<Category> {
  const slug = await ensureUniqueSlug(input.slug ?? input.name);

  const { data, error } = await serviceClient()
    .from('categories')
    .insert({
      name: input.name,
      slug,
      description: input.description ?? null,
      image_url: input.image_url ?? null,
      is_active: input.is_active ?? true,
    })
    .select('*')
    .single();

  if (error) throwSupabaseError(error, { operation: 'admin:createCategory' });
  invalidateCategoryCache();

  await recordAdminAction({
    adminUserId: adminId,
    action: ADMIN_ACTIONS.CATEGORY_CREATED,
    targetType: 'category',
    targetId: data.id,
    details: { name: data.name, slug: data.slug },
  });

  return data;
}

export async function adminUpdateCategory(
  adminId: string,
  categoryId: string,
  input: CategoryUpdateInput,
): Promise<Category> {
  const db = serviceClient();

  const { data: current, error: currentError } = await db
    .from('categories')
    .select('*')
    .eq('id', categoryId)
    .maybeSingle();

  if (currentError) throwSupabaseError(currentError, { operation: 'admin:updateCategory:lookup' });
  if (!current) throw AppError.notFound('That category could not be found.');

  const patch: TablesUpdate<'categories'> = { updated_at: new Date().toISOString() };
  if (input.name !== undefined) patch.name = input.name;
  if (input.slug !== undefined) patch.slug = await ensureUniqueSlug(input.slug, categoryId);
  if (input.description !== undefined) patch.description = input.description ?? null;
  if (input.image_url !== undefined) patch.image_url = input.image_url ?? null;
  if (input.is_active !== undefined) patch.is_active = input.is_active;

  const { data, error } = await db
    .from('categories')
    .update(patch)
    .eq('id', categoryId)
    .select('*')
    .single();

  if (error) throwSupabaseError(error, { operation: 'admin:updateCategory' });
  invalidateCategoryCache();

  const action =
    input.is_active === true && !current.is_active
      ? ADMIN_ACTIONS.CATEGORY_ACTIVATED
      : input.is_active === false && current.is_active
        ? ADMIN_ACTIONS.CATEGORY_DEACTIVATED
        : ADMIN_ACTIONS.CATEGORY_UPDATED;

  await recordAdminAction({
    adminUserId: adminId,
    action,
    targetType: 'category',
    targetId: categoryId,
    details: { changed: Object.keys(patch).filter((key) => key !== 'updated_at') },
  });

  return data;
}

/** Deletion is blocked while products still reference the category. */
export async function adminDeleteCategory(adminId: string, categoryId: string): Promise<void> {
  const db = serviceClient();

  const { count, error: countError } = await db
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('category_id', categoryId);

  if (countError) throwSupabaseError(countError, { operation: 'admin:deleteCategory:count' });
  if ((count ?? 0) > 0) {
    throw AppError.conflict(
      `This category still contains ${count} product${count === 1 ? '' : 's'}. Move or delete them first, or deactivate the category instead.`,
    );
  }

  const { error } = await db.from('categories').delete().eq('id', categoryId);
  if (error) throwSupabaseError(error, { operation: 'admin:deleteCategory' });
  invalidateCategoryCache();

  await recordAdminAction({
    adminUserId: adminId,
    action: ADMIN_ACTIONS.CATEGORY_DELETED,
    targetType: 'category',
    targetId: categoryId,
  });
}
