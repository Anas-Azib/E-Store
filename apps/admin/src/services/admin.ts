import type {
  AdminActionRow,
  AdminCustomer,
  AdminDashboardStats,
  AdminOrderRow,
  AdminRole,
  Category,
  CategoryCreateInput,
  CategoryUpdateInput,
  DigitalKeyStatus,
  DigitalProduct,
  DigitalProductInput,
  OrderStatus,
  Paginated,
  PaymentStatus,
  ProductCreateInput,
  ProductFilters,
  ProductImage,
  ProductImageInput,
  ProductUpdateInput,
  ProductWithRelations,
} from '@estore/types';
import * as api from '@estore/database/api';
import type { AdminCategoryRow, AdminDigitalKeyRow, AdminOrderDetail } from '@estore/database/api';
import { AppError } from '@estore/utils';
import { supabase } from '../lib/supabase';

export type { AdminCategoryRow, AdminDigitalKeyRow, AdminOrderDetail };

export interface AdminSession {
  user_id: string;
  email: string | null;
  role: AdminRole;
}

export interface AdminProductQuery {
  q?: string;
  status?: 'active' | 'inactive';
  type?: 'physical' | 'digital';
  category?: string;
  page?: number;
  page_size?: number;
}

/**
 * The dashboard talks to Supabase directly, exactly like the storefront does.
 *
 * It holds no elevated credential: it uses the same public anon key, and every
 * write it attempts is checked against the "administrators write" RLS policies.
 * Signing in here grants nothing that the database has not already granted.
 */
export const adminApi = {
  /** Resolves the caller's administrator role, or throws if they have none. */
  session: async (): Promise<AdminSession> => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw AppError.unauthorized();

    const role = await api.requireAdminRole(supabase, data.user.id);
    if (!role) {
      throw AppError.forbidden(
        'This account is not registered as a store administrator. Ask a super admin to add you to admin_users.',
      );
    }
    return { user_id: data.user.id, email: data.user.email ?? null, role };
  },

  stats: (): Promise<AdminDashboardStats> => api.adminDashboardStats(supabase),

  /* products */
  products: (query: AdminProductQuery = {}): Promise<Paginated<ProductWithRelations>> => {
    const filters: ProductFilters = {
      ...(query.q ? { q: query.q } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(query.category ? { category: query.category } : {}),
      page: query.page ?? 1,
      page_size: query.page_size ?? 20,
      sort: 'newest',
    };
    return api.listProducts(supabase, filters, {
      includeInactive: true,
      ...(query.status ? { status: query.status } : {}),
    });
  },

  product: (id: string): Promise<ProductWithRelations> => api.adminGetProduct(supabase, id),

  createProduct: async (input: ProductCreateInput): Promise<ProductWithRelations> => {
    const id = await api.adminCreateProduct(supabase, input);
    return api.adminGetProduct(supabase, id);
  },

  updateProduct: async (id: string, input: ProductUpdateInput): Promise<ProductWithRelations> => {
    await api.adminUpdateProduct(supabase, id, input);
    return api.adminGetProduct(supabase, id);
  },

  deleteProduct: (id: string): Promise<void> => api.adminDeleteProduct(supabase, id),

  addImage: (productId: string, input: ProductImageInput): Promise<ProductImage> =>
    api.adminAddProductImage(supabase, productId, input),

  deleteImage: (_productId: string, imageId: string): Promise<void> =>
    api.adminDeleteProductImage(supabase, imageId),

  setDigitalDelivery: (productId: string, input: DigitalProductInput): Promise<DigitalProduct> =>
    api.adminSetDigitalDelivery(supabase, productId, input),

  /* categories */
  categories: (): Promise<AdminCategoryRow[]> => api.adminListCategories(supabase),
  createCategory: (input: CategoryCreateInput): Promise<Category> =>
    api.adminCreateCategory(supabase, input),
  updateCategory: (id: string, input: CategoryUpdateInput): Promise<Category> =>
    api.adminUpdateCategory(supabase, id, input),
  deleteCategory: (id: string): Promise<void> => api.adminDeleteCategory(supabase, id),

  /* digital */
  digitalInventory: () => api.adminDigitalInventory(supabase),
  keys: (
    query: {
      product_id?: string;
      status?: DigitalKeyStatus;
      q?: string;
      page?: number;
      page_size?: number;
    } = {},
  ): Promise<Paginated<AdminDigitalKeyRow>> => api.adminListKeys(supabase, query),
  addKeys: (input: { product_id: string; codes: string[] }) =>
    api.adminAddDigitalKeys(supabase, input.product_id, input.codes),
  setKeyStatus: (keyId: string, status: 'available' | 'disabled'): Promise<void> =>
    api.adminSetKeyStatus(supabase, keyId, status),

  /* orders */
  orders: (
    query: {
      status?: OrderStatus;
      payment_status?: PaymentStatus;
      q?: string;
      page?: number;
      page_size?: number;
    } = {},
  ): Promise<Paginated<AdminOrderRow>> => api.adminListOrders(supabase, query),
  order: (id: string): Promise<AdminOrderDetail> => api.adminGetOrder(supabase, id),
  updateOrder: async (
    id: string,
    input: {
      status?: OrderStatus;
      payment_status?: PaymentStatus;
      transaction_id?: string;
      note?: string;
    },
  ): Promise<AdminOrderDetail> => {
    await api.adminUpdateOrder(supabase, id, input);
    return api.adminGetOrder(supabase, id);
  },

  /* people + audit */
  customers: (query: { q?: string; page?: number; page_size?: number } = {}): Promise<
    Paginated<AdminCustomer>
  > => api.adminListCustomers(supabase, query),
  actions: (query: { action?: string; page?: number; page_size?: number } = {}): Promise<
    Paginated<AdminActionRow>
  > => api.adminListActions(supabase, query),
};
