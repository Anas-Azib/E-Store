import type { Tables } from './database.types';
import type { OrderProductType, ProductType } from './database.types';

export type Profile = Tables<'profiles'>;
export type Category = Tables<'categories'>;
export type Product = Tables<'products'>;
export type ProductImage = Tables<'product_images'>;
export type DigitalProduct = Tables<'digital_products'>;
export type DigitalProductKey = Tables<'digital_product_keys'>;
export type Address = Tables<'addresses'>;
export type CartItemRow = Tables<'cart_items'>;
export type Order = Tables<'orders'>;
export type OrderItem = Tables<'order_items'>;
export type Payment = Tables<'payments'>;
export type UserSettings = Tables<'user_settings'>;
export type AdminUser = Tables<'admin_users'>;
export type AdminAction = Tables<'admin_actions'>;

/** A product joined with the data the storefront needs to render a card or page. */
export interface ProductWithRelations extends Product {
  category: Pick<Category, 'id' | 'name' | 'slug'> | null;
  images: ProductImage[];
  digital: DigitalProduct | null;
}

/** Cart line as returned by the API: the row plus a live product snapshot. */
export interface CartLine {
  id: string;
  product_id: string;
  quantity: number;
  product: ProductWithRelations;
  /** quantity * product.price, rounded to 2 decimals */
  line_total: number;
  /** Set when the requested quantity can no longer be fulfilled. */
  issue: CartLineIssue | null;
}

export type CartLineIssue =
  | { type: 'unavailable'; message: string }
  | { type: 'insufficient_stock'; message: string; available: number };

export interface CartTotals {
  subtotal: number;
  delivery_fee: number;
  total: number;
  currency: string;
  item_count: number;
  product_type: OrderProductType | null;
  has_physical: boolean;
  has_digital: boolean;
}

export interface CartSummary {
  items: CartLine[];
  totals: CartTotals;
  /** True when at least one line has an issue that blocks checkout. */
  has_blocking_issues: boolean;
}

/** Order joined with its line items and payment record. */
export interface OrderWithRelations extends Order {
  items: OrderItem[];
  payment: Payment | null;
}

/** A digital code released to the customer who owns the paid order. */
export interface ReleasedDigitalKey {
  key_id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  code: string;
  delivery_type: string | null;
  instructions: string | null;
  sold_at: string | null;
}

export interface OrderDetail extends OrderWithRelations {
  /** Only populated for the owner of a paid order that contains digital goods. */
  digital_keys: ReleasedDigitalKey[];
  /** Explains why digital keys are not yet available, when they are not. */
  digital_keys_status: DigitalKeysStatus;
}

export type DigitalKeysStatus =
  | 'not_applicable'
  | 'awaiting_payment'
  | 'released'
  | 'unavailable';

export interface ProductFilters {
  category?: string;
  categories?: string[];
  q?: string;
  brand?: string;
  brands?: string[];
  type?: ProductType;
  min_price?: number;
  max_price?: number;
  in_stock?: boolean;
  featured?: boolean;
  sort?: ProductSort;
  page?: number;
  page_size?: number;
}

export type ProductSort = 'newest' | 'price_asc' | 'price_desc' | 'name_asc' | 'name_desc';

export interface Paginated<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface CatalogFacets {
  brands: string[];
  price_range: { min: number; max: number };
}

export interface AdminDashboardStats {
  revenue_total: number;
  revenue_paid: number;
  currency: string;
  orders_total: number;
  orders_by_status: Record<string, number>;
  products_total: number;
  products_active: number;
  products_out_of_stock: number;
  customers_total: number;
  digital_keys_available: number;
  digital_keys_sold: number;
  digital_keys_reserved: number;
  low_stock: Array<{ id: string; name: string; sku: string; stock_quantity: number }>;
  recent_orders: Array<
    Pick<Order, 'id' | 'total' | 'status' | 'payment_status' | 'created_at'> & {
      customer_name: string | null;
      customer_email: string | null;
    }
  >;
}

export interface AdminCustomer {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  created_at: string;
  order_count: number;
  total_spent: number;
  is_admin: boolean;
}

export interface AdminOrderRow extends Order {
  customer_name: string | null;
  customer_email: string | null;
  item_count: number;
}

export interface AdminActionRow extends AdminAction {
  admin_name: string | null;
  admin_email: string | null;
}

export interface DigitalKeyInventory {
  product_id: string;
  product_name: string;
  sku: string;
  available: number;
  reserved: number;
  sold: number;
  disabled: number;
}

/** Result of a checkout attempt. */
export interface CheckoutResult {
  order: OrderWithRelations;
  /**
   * Explains what actually happened with payment. The UI must not claim a
   * payment succeeded unless `payment_status` is `paid`.
   */
  payment_notice: string;
  digital_keys_reserved: number;
}
