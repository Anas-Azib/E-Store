import {
  DEFAULT_CURRENCY,
  DELIVERY_FEE_SAR,
  DIGITAL_DELIVERY_FEE_SAR,
} from '@estore/types';
import type { OrderProductType, ProductType } from '@estore/types';

/** Rounds to 2 decimals without floating point drift (e.g. 1.005 -> 1.01). */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function toMinorUnits(value: number): number {
  return Math.round(round2(value) * 100);
}

export function fromMinorUnits(value: number): number {
  return round2(value / 100);
}

export interface PricedLine {
  price: number;
  quantity: number;
  product_type: ProductType;
}

export interface ComputedTotals {
  subtotal: number;
  delivery_fee: number;
  total: number;
  item_count: number;
  has_physical: boolean;
  has_digital: boolean;
  product_type: OrderProductType | null;
}

/**
 * Single source of truth for order maths. The server calls this to build the
 * authoritative totals; the client calls it only to preview them.
 */
export function computeTotals(lines: readonly PricedLine[]): ComputedTotals {
  let subtotalMinor = 0;
  let itemCount = 0;
  let hasPhysical = false;
  let hasDigital = false;

  for (const line of lines) {
    const quantity = Math.max(0, Math.trunc(line.quantity));
    if (quantity === 0) continue;
    subtotalMinor += toMinorUnits(line.price) * quantity;
    itemCount += quantity;
    if (line.product_type === 'physical') hasPhysical = true;
    if (line.product_type === 'digital') hasDigital = true;
  }

  const deliveryFee = hasPhysical ? DELIVERY_FEE_SAR : DIGITAL_DELIVERY_FEE_SAR;
  const subtotal = fromMinorUnits(subtotalMinor);

  return {
    subtotal,
    delivery_fee: itemCount === 0 ? 0 : deliveryFee,
    total: round2(subtotal + (itemCount === 0 ? 0 : deliveryFee)),
    item_count: itemCount,
    has_physical: hasPhysical,
    has_digital: hasDigital,
    product_type: resolveOrderProductType(hasPhysical, hasDigital),
  };
}

export function resolveOrderProductType(
  hasPhysical: boolean,
  hasDigital: boolean,
): OrderProductType | null {
  if (hasPhysical && hasDigital) return 'mixed';
  if (hasPhysical) return 'physical';
  if (hasDigital) return 'digital';
  return null;
}

/** `SAR 1,299.00` — Intl with a hard fallback so the UI never renders `NaN`. */
export function formatCurrency(
  value: number,
  currency: string = DEFAULT_CURRENCY,
  locale = 'en-US',
): string {
  const amount = Number.isFinite(value) ? value : 0;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'code',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
      .format(amount)
      .replace(/\u00a0/g, ' ');
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

/** Compact form for dense tables: `SAR 1.3k`. */
export function formatCompactCurrency(value: number, currency = DEFAULT_CURRENCY): string {
  const amount = Number.isFinite(value) ? value : 0;
  if (Math.abs(amount) < 1000) return formatCurrency(amount, currency);
  try {
    const compact = new Intl.NumberFormat('en-US', {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(amount);
    return `${currency} ${compact}`;
  } catch {
    return `${currency} ${amount.toFixed(0)}`;
  }
}
