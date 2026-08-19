import type {
  AdminRole,
  DigitalDeliveryType,
  DigitalKeyStatus,
  OrderProductType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductType,
  ThemePreference,
} from './database.types';

/** Fixed delivery fee for any order that contains at least one physical product. */
export const DELIVERY_FEE_SAR = 10;

/** Digital-only orders never carry a delivery fee. */
export const DIGITAL_DELIVERY_FEE_SAR = 0;

export const DEFAULT_CURRENCY = 'SAR';

export const MAX_CART_QUANTITY = 20;

export const PRODUCT_TYPES: readonly ProductType[] = ['physical', 'digital'] as const;

export const ORDER_PRODUCT_TYPES: readonly OrderProductType[] = [
  'physical',
  'digital',
  'mixed',
] as const;

export const ORDER_STATUSES: readonly OrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'completed',
] as const;

export const PAYMENT_METHODS: readonly PaymentMethod[] = ['card', 'cash'] as const;

export const PAYMENT_STATUSES: readonly PaymentStatus[] = [
  'pending',
  'paid',
  'failed',
  'refunded',
] as const;

export const DIGITAL_DELIVERY_TYPES: readonly DigitalDeliveryType[] = [
  'key',
  'code',
  'credit',
  'download',
] as const;

export const DIGITAL_KEY_STATUSES: readonly DigitalKeyStatus[] = [
  'available',
  'reserved',
  'sold',
  'disabled',
] as const;

export const THEME_PREFERENCES: readonly ThemePreference[] = ['light', 'dark', 'system'] as const;

export const ADMIN_ROLES: readonly AdminRole[] = ['admin', 'super_admin'] as const;

/**
 * Order statuses an admin may move an order into, keyed by the current status.
 * Terminal states (`cancelled`, `completed`) cannot be left again.
 */
export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['confirmed', 'processing', 'cancelled'],
  confirmed: ['processing', 'shipped', 'cancelled'],
  processing: ['shipped', 'completed', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: ['completed'],
  cancelled: [],
  completed: [],
};

/** Statuses that mean the order is no longer fulfillable and reserves must be released. */
export const CANCELLED_ORDER_STATUSES: readonly OrderStatus[] = ['cancelled'] as const;

export const ADMIN_ACTIONS = {
  PRODUCT_CREATED: 'PRODUCT_CREATED',
  PRODUCT_UPDATED: 'PRODUCT_UPDATED',
  PRODUCT_DELETED: 'PRODUCT_DELETED',
  PRODUCT_ACTIVATED: 'PRODUCT_ACTIVATED',
  PRODUCT_DEACTIVATED: 'PRODUCT_DEACTIVATED',
  PRODUCT_IMAGE_ADDED: 'PRODUCT_IMAGE_ADDED',
  PRODUCT_IMAGE_DELETED: 'PRODUCT_IMAGE_DELETED',
  CATEGORY_CREATED: 'CATEGORY_CREATED',
  CATEGORY_UPDATED: 'CATEGORY_UPDATED',
  CATEGORY_DELETED: 'CATEGORY_DELETED',
  CATEGORY_ACTIVATED: 'CATEGORY_ACTIVATED',
  CATEGORY_DEACTIVATED: 'CATEGORY_DEACTIVATED',
  DIGITAL_PRODUCT_UPSERTED: 'DIGITAL_PRODUCT_UPSERTED',
  DIGITAL_KEY_ADDED: 'DIGITAL_KEY_ADDED',
  DIGITAL_KEY_DISABLED: 'DIGITAL_KEY_DISABLED',
  DIGITAL_KEY_ENABLED: 'DIGITAL_KEY_ENABLED',
  ORDER_STATUS_CHANGED: 'ORDER_STATUS_CHANGED',
  ORDER_PAYMENT_STATUS_CHANGED: 'ORDER_PAYMENT_STATUS_CHANGED',
} as const;

export type AdminActionName = (typeof ADMIN_ACTIONS)[keyof typeof ADMIN_ACTIONS];

/** Labels used by both storefront and dashboard so wording never drifts. */
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  completed: 'Completed',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: 'Awaiting payment',
  paid: 'Paid',
  failed: 'Failed',
  refunded: 'Refunded',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  card: 'Card',
  cash: 'Cash on delivery',
};

export const DIGITAL_DELIVERY_LABELS: Record<DigitalDeliveryType, string> = {
  key: 'Activation key',
  code: 'Redeem code',
  credit: 'Store credit',
  download: 'Download link',
};
