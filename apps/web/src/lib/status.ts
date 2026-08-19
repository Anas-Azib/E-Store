import type { BadgeTone } from '@estore/ui';
import type { OrderStatus, PaymentStatus } from '@estore/types';

export function orderTone(status: OrderStatus): BadgeTone {
  switch (status) {
    case 'completed':
    case 'delivered':
      return 'success';
    case 'cancelled':
      return 'danger';
    case 'shipped':
    case 'processing':
      return 'info';
    case 'confirmed':
      return 'accent';
    default:
      return 'neutral';
  }
}

export function paymentTone(status: PaymentStatus): BadgeTone {
  switch (status) {
    case 'paid':
      return 'success';
    case 'failed':
      return 'danger';
    case 'refunded':
      return 'warning';
    default:
      return 'neutral';
  }
}
