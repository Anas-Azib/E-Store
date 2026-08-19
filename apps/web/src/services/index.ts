import type {
  Address,
  AddressInput,
  AdminRole,
  CartSummary,
  CatalogFacets,
  Category,
  CheckoutInput,
  CheckoutResult,
  OrderDetail,
  OrderWithRelations,
  Paginated,
  Profile,
  ProfileUpdateInput,
  ProductFilters,
  ProductWithRelations,
  UserSettings,
  UserSettingsInput,
} from '@estore/types';
import * as api from '@estore/database/api';
import { AppError } from '@estore/utils';
import { supabase } from '../lib/supabase';

/**
 * The storefront talks to Supabase directly.
 *
 * There is no application server: Row Level Security decides what each query
 * may see, and the money-and-stock operations are database functions that the
 * browser can only invoke by name. The shared query layer lives in
 * `@estore/database/api` so the admin app runs the exact same code.
 */

async function currentUserId(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw AppError.unauthorized();
  return data.user.id;
}

/* ------------------------------------------------------------------ catalog */

export const catalogService = {
  categories: (): Promise<Category[]> => api.listCategories(supabase),

  facets: (): Promise<CatalogFacets> => api.getFacets(supabase),

  products: (
    filters: ProductFilters = {},
    signal?: AbortSignal,
  ): Promise<Paginated<ProductWithRelations>> =>
    api.listProducts(supabase, filters, signal ? { signal } : {}),

  featured: (limit = 8): Promise<ProductWithRelations[]> =>
    api.getFeaturedProducts(supabase, limit),

  product: async (
    slug: string,
    signal?: AbortSignal,
  ): Promise<{ product: ProductWithRelations; related: ProductWithRelations[] }> => {
    const product = await api.getProductBySlug(supabase, slug, signal ? { signal } : {});
    const related = product.category
      ? await api.getRelatedProducts(supabase, product.id, product.category.id, 4)
      : [];
    return { product, related };
  },

  productById: (id: string): Promise<ProductWithRelations> => api.getProductById(supabase, id),
};

/* --------------------------------------------------------------------- cart */

export const cartService = {
  get: async (): Promise<CartSummary> => api.getCart(supabase, await currentUserId()),
  add: async (productId: string, quantity = 1): Promise<CartSummary> =>
    api.addToCart(supabase, await currentUserId(), productId, quantity),
  update: async (itemId: string, quantity: number): Promise<CartSummary> =>
    api.updateCartItem(supabase, await currentUserId(), itemId, quantity),
  remove: async (itemId: string): Promise<CartSummary> =>
    api.removeCartItem(supabase, await currentUserId(), itemId),
  clear: async (): Promise<CartSummary> => api.clearCart(supabase, await currentUserId()),
};

/* ------------------------------------------------------------------- orders */

export const orderService = {
  list: async (): Promise<OrderWithRelations[]> => api.listOrders(supabase, await currentUserId()),
  get: (orderId: string): Promise<OrderDetail> => api.getOrderDetail(supabase, orderId),
  checkout: (input: CheckoutInput): Promise<CheckoutResult> => api.checkout(supabase, input),
  cancel: (orderId: string): Promise<void> => api.cancelOrder(supabase, orderId),
};

/* ------------------------------------------------------------------ account */

export interface AccountPayload {
  profile: Profile;
  settings: UserSettings;
  admin_role: AdminRole | null;
}

export const accountService = {
  me: async (): Promise<AccountPayload> => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw AppError.unauthorized();

    const [profile, settings, adminRole] = await Promise.all([
      api.getProfile(supabase, data.user.id, data.user.email ?? null),
      api.getSettings(supabase, data.user.id),
      api.getAdminRole(supabase, data.user.id),
    ]);

    return { profile, settings, admin_role: adminRole };
  },

  updateProfile: async (input: ProfileUpdateInput): Promise<Profile> =>
    api.updateProfile(supabase, await currentUserId(), input),

  settings: async (): Promise<UserSettings> => api.getSettings(supabase, await currentUserId()),

  updateSettings: async (input: UserSettingsInput): Promise<UserSettings> =>
    api.updateSettings(supabase, await currentUserId(), input),

  addresses: async (): Promise<Address[]> => api.listAddresses(supabase, await currentUserId()),

  createAddress: async (input: AddressInput): Promise<Address> =>
    api.createAddress(supabase, await currentUserId(), input),

  updateAddress: async (id: string, input: AddressInput): Promise<Address> =>
    api.updateAddress(supabase, await currentUserId(), id, input),

  deleteAddress: (id: string): Promise<void> => api.deleteAddress(supabase, id),
};

export { supportService } from './support';
export { paymentService, isOrderPaid, settleAndReconcile } from './payment';
export type { SettlementOutcome, SettlementResult } from './payment';
