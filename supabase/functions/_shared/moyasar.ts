/**
 * Moyasar API client — Edge Function side only.
 *
 * This module reads MOYASAR_SECRET_KEY. It must never be imported by anything
 * that is bundled for a browser. Nothing under `supabase/functions/` is part of
 * the Vite build, which is what keeps that guarantee structural rather than a
 * matter of discipline.
 */

export const MOYASAR_API_BASE = 'https://api.moyasar.com/v1';

/** A Moyasar payment, narrowed to the fields settlement actually depends on. */
export interface MoyasarPayment {
  id: string;
  status: string;
  amount: number;
  currency: string;
  refunded: number;
  captured: number;
  description: string | null;
  source: Record<string, unknown> | null;
  metadata: Record<string, string> | null;
  created_at: string;
}

export class MoyasarError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 502,
  ) {
    super(message);
    this.name = 'MoyasarError';
  }
}

/**
 * Reads the secret key, failing loudly rather than silently degrading.
 * A missing key must never be mistaken for a failed payment.
 */
export function requireSecretKey(): string {
  const key = Deno.env.get('MOYASAR_SECRET_KEY')?.trim();
  if (!key) {
    throw new MoyasarError(
      'PAYMENT_NOT_CONFIGURED',
      'Card payments are not configured on this deployment.',
      503,
    );
  }
  if (!key.startsWith('sk_')) {
    throw new MoyasarError(
      'PAYMENT_NOT_CONFIGURED',
      'The configured Moyasar secret key is malformed. It must begin with sk_test_ or sk_live_.',
      503,
    );
  }
  return key;
}

/** Moyasar authenticates with HTTP Basic: secret key as username, empty password. */
function authHeader(secretKey: string): string {
  return `Basic ${btoa(`${secretKey}:`)}`;
}

/**
 * Fetches a payment straight from Moyasar. This is the only statement about a
 * payment that this system trusts — never the browser, never the query string,
 * never a webhook body.
 */
export async function fetchPayment(paymentId: string): Promise<MoyasarPayment> {
  const secretKey = requireSecretKey();

  let response: Response;
  try {
    response = await fetch(`${MOYASAR_API_BASE}/payments/${encodeURIComponent(paymentId)}`, {
      method: 'GET',
      headers: { Authorization: authHeader(secretKey), Accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new MoyasarError(
      'SERVICE_UNAVAILABLE',
      'We could not reach the payment provider. Please check your orders before retrying — no order is marked paid unless we can confirm the payment.',
      503,
    );
  }

  if (response.status === 401 || response.status === 403) {
    // Log for the operator; tell the customer nothing about our credentials.
    console.error('moyasar: authentication rejected — check MOYASAR_SECRET_KEY');
    throw new MoyasarError(
      'PAYMENT_NOT_CONFIGURED',
      'Card payments are misconfigured on this deployment.',
      503,
    );
  }

  if (response.status === 404) {
    throw new MoyasarError('NOT_FOUND', 'That payment could not be found.', 404);
  }

  if (!response.ok) {
    console.error('moyasar: unexpected response', response.status);
    throw new MoyasarError(
      'SERVICE_UNAVAILABLE',
      'The payment provider returned an unexpected response. Please try again.',
      502,
    );
  }

  const payment = (await response.json()) as MoyasarPayment;
  if (!payment?.id) {
    throw new MoyasarError('SERVICE_UNAVAILABLE', 'The payment provider returned an unreadable response.', 502);
  }
  return payment;
}
