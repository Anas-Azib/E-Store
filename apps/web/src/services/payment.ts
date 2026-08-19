import type { OrderWithRelations } from '@estore/types';
import { AppError } from '@estore/utils';
import { supabase } from '../lib/supabase';

/**
 * Card payment settlement.
 *
 * The browser's only role is to say "this payment id, this order id". It sends
 * no amount and no status: the Edge Function fetches the payment from Moyasar
 * with the secret key and the database decides whether it matches. A response
 * from this call is the *only* thing the UI may treat as proof of payment.
 */

export type SettlementOutcome = 'paid' | 'already_paid' | 'failed';

export interface SettlementResult {
  outcome: SettlementOutcome;
  order_id: string;
  payment_id: string;
  released_keys?: number;
  total?: number;
  currency?: string;
  reason?: string;
}

interface FunctionFailure {
  ok: false;
  error: { code: string; message: string };
}

export const paymentService = {
  /**
   * Verifies a Moyasar payment server-side and settles the order.
   * Safe to call repeatedly for the same payment — the database transition is
   * idempotent, so a refresh or a double callback returns `already_paid`.
   */
  async verify(orderId: string, paymentId: string): Promise<SettlementResult> {
    const { data, error } = await supabase.functions.invoke<
      { ok: true; data: SettlementResult } | FunctionFailure
    >('verify-payment', {
      body: { order_id: orderId, payment_id: paymentId },
    });

    if (error) {
      // supabase-js surfaces a non-2xx as a FunctionsHttpError whose body holds
      // our structured failure. Recover the real message where we can.
      const context = (error as { context?: Response }).context;
      if (context && typeof context.json === 'function') {
        try {
          const body = (await context.json()) as FunctionFailure;
          if (body && body.ok === false) {
            throw new AppError(
              body.error.code as never,
              body.error.message,
              context.status ?? 500,
            );
          }
        } catch (parsed) {
          if (parsed instanceof AppError) throw parsed;
        }
      }
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'We could not reach the payment service to confirm your payment. Your order is safe — open it from Orders to check its status.',
        503,
      );
    }

    if (!data || data.ok !== true) {
      throw new AppError(
        'INTERNAL_ERROR',
        'The payment service returned an unreadable response.',
        502,
      );
    }

    return data.data;
  },
};

/** Convenience: has this order already been settled? */
export function isOrderPaid(order: Pick<OrderWithRelations, 'payment_status'>): boolean {
  return order.payment_status === 'paid';
}
