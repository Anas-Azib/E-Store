/**
 * POST /functions/v1/moyasar-webhook
 *
 * Server-to-server settlement, so an order still completes when the customer
 * closes the tab before being redirected back. The browser callback and this
 * endpoint converge on the same idempotent `confirm_card_payment`, so whichever
 * arrives first wins and the second is a no-op.
 *
 * Two things are deliberately not trusted: the amount in the webhook body, and
 * the status in the webhook body. The payment is re-fetched from Moyasar with
 * the secret key before anything is applied.
 */
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { fetchPayment, MoyasarError } from '../_shared/moyasar.ts';
import { fail, ok, preflight } from '../_shared/http.ts';

interface WebhookBody {
  type?: string;
  secret_token?: string;
  data?: { id?: string; metadata?: Record<string, string> | null };
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return preflight(request);
  if (request.method !== 'POST') return fail('BAD_REQUEST', 'Use POST.', 405, request);

  const expectedToken = Deno.env.get('MOYASAR_WEBHOOK_SECRET')?.trim();
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !serviceKey) {
    console.error('moyasar-webhook: Supabase environment is incomplete');
    return fail('INTERNAL_ERROR', 'Misconfigured.', 500, request);
  }
  if (!expectedToken) {
    // Refuse rather than accept unauthenticated settlement instructions.
    console.error('moyasar-webhook: MOYASAR_WEBHOOK_SECRET is not set — rejecting');
    return fail('FORBIDDEN', 'Webhook is not configured.', 403, request);
  }

  let body: WebhookBody;
  try {
    body = (await request.json()) as WebhookBody;
  } catch {
    return fail('BAD_REQUEST', 'Unreadable body.', 400, request);
  }

  // Moyasar puts the shared secret in the body, not a header.
  if (body.secret_token !== expectedToken) {
    console.error('moyasar-webhook: rejected a request with a bad secret_token');
    return fail('FORBIDDEN', 'Invalid webhook token.', 403, request);
  }

  const paymentId = body.data?.id;
  if (!paymentId) return fail('BAD_REQUEST', 'No payment id in the event.', 400, request);

  let payment;
  try {
    payment = await fetchPayment(paymentId);
  } catch (error) {
    if (error instanceof MoyasarError) {
      // 5xx tells Moyasar to retry; a 404 payment never will succeed, so accept.
      return error.status === 404
        ? ok({ outcome: 'ignored', reason: 'payment not found' }, 200, request)
        : fail(error.code, error.message, error.status);
    }
    console.error('moyasar-webhook: unexpected error', error);
    return fail('INTERNAL_ERROR', 'Verification failed.', 500, request);
  }

  const orderId = payment.metadata?.order_id;
  if (!orderId) {
    // Not one of ours — acknowledge so Moyasar stops retrying.
    return ok({ outcome: 'ignored', reason: 'no order_id in payment metadata' }, 200, request);
  }

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  const { data: result, error: rpcError } = await admin.rpc('confirm_card_payment', {
    p_order_id: orderId,
    p_payment_id: payment.id,
    p_amount_minor: payment.amount,
    p_currency: payment.currency,
    p_provider_status: payment.status,
  });

  if (rpcError) {
    console.error('moyasar-webhook: settlement failed', rpcError);
    // A mismatch is final: acknowledge so Moyasar does not retry forever, and
    // leave the evidence in the log for an operator.
    if (['PT404', 'PT409', 'PT412', '23505'].includes(rpcError.code ?? '')) {
      return ok({ outcome: 'rejected', reason: rpcError.code }, 200, request);
    }
    return fail('INTERNAL_ERROR', 'Could not apply the payment.', 500, request);
  }

  return ok(result, 200, request);
});
