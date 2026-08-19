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

export type SettlementOutcome = 'paid' | 'already_paid' | 'failed' | 'pending';

export interface SettlementResult {
  outcome: SettlementOutcome;
  order_id: string;
  payment_id: string;
  released_keys?: number;
  total?: number;
  currency?: string;
  reason?: string;
  provider_status?: string;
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
      // our structured failure. A network-level failure (FunctionsFetchError)
      // has no Response at all — that case falls through to the generic error,
      // and the caller is expected to reconcile against the order itself.
      const context = (error as { context?: Response }).context;
      if (context && typeof context.json === 'function') {
        let parsed: FunctionFailure | null = null;
        try {
          parsed = (await context.json()) as FunctionFailure;
        } catch {
          parsed = null;
        }
        if (parsed && parsed.ok === false) {
          throw new AppError(parsed.error.code as never, parsed.error.message, context.status ?? 500);
        }
      }
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'We could not reach the payment service to confirm your payment.',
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

/**
 * Settles an order, reconciling against the database if verification fails.
 *
 * Verification is not the only way an order gets paid: the Moyasar webhook
 * settles server-to-server and may well have finished first. So a failed or
 * unreachable verify call is not evidence of a failed payment — the order row
 * is. Reading it back (under the customer's own RLS policy) is what stops the
 * UI from telling someone their payment failed when it plainly succeeded.
 */
export async function settleAndReconcile(
  orderId: string,
  paymentId: string,
  options: { attempts?: number } = {},
): Promise<{ result: SettlementResult; reconciled: boolean }> {
  const attempts = options.attempts ?? 4;

  try {
    // A 3-D Secure payment can still be `initiated` at the moment the customer
    // is redirected back. That is not a failure — wait and ask again.
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const result = await paymentService.verify(orderId, paymentId);
      if (result.outcome !== 'pending') return { result, reconciled: false };
      if (attempt < attempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
      }
    }
    // Still unfinished after several tries: report it as pending rather than
    // inventing an outcome. The webhook will settle it when the bank confirms.
    return {
      result: { outcome: 'pending', order_id: orderId, payment_id: paymentId },
      reconciled: false,
    };
  } catch (error) {
    const order = await readOrderState(orderId);

    if (order?.payment_status === 'paid') {
      // The webhook got there first, or verification succeeded and only the
      // response was lost. Either way the order is paid — say so.
      return {
        result: {
          outcome: 'already_paid',
          order_id: orderId,
          payment_id: paymentId,
          total: order.total,
          currency: order.currency,
        },
        reconciled: true,
      };
    }

    throw error;
  }
}

interface OrderState {
  payment_status: string;
  total: number;
  currency: string;
}

/** Reads just enough of the order to decide what to show. */
async function readOrderState(orderId: string): Promise<OrderState | null> {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('payment_status, total, payment:payments(currency)')
      .eq('id', orderId)
      .maybeSingle();

    if (error || !data) return null;

    const payment = Array.isArray(data.payment) ? data.payment[0] : data.payment;
    return {
      payment_status: data.payment_status,
      total: Number(data.total),
      currency: (payment as { currency?: string } | null)?.currency ?? 'SAR',
    };
  } catch {
    return null;
  }
}
