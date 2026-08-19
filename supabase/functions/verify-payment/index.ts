/**
 * POST /functions/v1/verify-payment   { order_id, payment_id }
 *
 * The single path by which a card payment can settle an order.
 *
 * It runs in Supabase, not in the browser and not on Vercel, because it is the
 * only component allowed to hold MOYASAR_SECRET_KEY. The caller supplies two
 * identifiers and nothing else — no amount, no status, no total. Those come
 * from Moyasar and from the database respectively, and must agree.
 */
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { fetchPayment, MoyasarError } from '../_shared/moyasar.ts';
import { fail, mapDatabaseError, ok, preflight } from '../_shared/http.ts';

interface VerifyRequest {
  order_id?: unknown;
  payment_id?: unknown;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return preflight(request);
  if (request.method !== 'POST') return fail('BAD_REQUEST', 'Use POST.', 405, request);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !serviceKey || !anonKey) {
    console.error('verify-payment: Supabase environment is incomplete');
    return fail('INTERNAL_ERROR', 'The payment service is misconfigured.', 500, request);
  }

  // ---- who is asking ------------------------------------------------------
  const authorization = request.headers.get('Authorization') ?? '';
  const token = authorization.toLowerCase().startsWith('bearer ')
    ? authorization.slice(7).trim()
    : '';
  if (!token) return fail('UNAUTHORIZED', 'You need to sign in to confirm a payment.', 401, request);

  const asUser = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });

  const { data: userData, error: userError } = await asUser.auth.getUser();
  if (userError || !userData?.user) {
    return fail('UNAUTHORIZED', 'Your session has expired. Please sign in again.', 401, request);
  }
  const userId = userData.user.id;

  // ---- what are they asking about ----------------------------------------
  let body: VerifyRequest;
  try {
    body = (await request.json()) as VerifyRequest;
  } catch {
    return fail('BAD_REQUEST', 'The request body could not be read.', 400, request);
  }

  const orderId = typeof body.order_id === 'string' ? body.order_id.trim() : '';
  const paymentId = typeof body.payment_id === 'string' ? body.payment_id.trim() : '';

  if (!UUID.test(orderId)) return fail('BAD_REQUEST', 'A valid order reference is required.', 400, request);
  if (!paymentId || paymentId.length > 100) {
    return fail('BAD_REQUEST', 'A valid payment reference is required.', 400, request);
  }

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  // The order must belong to the caller. Checked explicitly rather than relying
  // on RLS, because the settlement below runs with the service role.
  const { data: order, error: orderError } = await admin
    .from('orders')
    .select('id, user_id, total, payment_status, status')
    .eq('id', orderId)
    .maybeSingle();

  if (orderError) {
    const mapped = mapDatabaseError(orderError);
    return fail(mapped.code, mapped.message, mapped.status, request);
  }
  if (!order || order.user_id !== userId) {
    // Same answer either way: never confirm that someone else's order exists.
    return fail('NOT_FOUND', 'That order could not be found.', 404, request);
  }

  // ---- ask Moyasar, believe only Moyasar ----------------------------------
  let payment;
  try {
    payment = await fetchPayment(paymentId);
  } catch (error) {
    if (error instanceof MoyasarError) return fail(error.code, error.message, error.status, request);
    console.error('verify-payment: unexpected error fetching payment', error);
    return fail('INTERNAL_ERROR', 'We could not verify your payment. Please contact support.', 500, request);
  }

  // If the payment carries our order id, it has to be this order.
  const taggedOrderId = payment.metadata?.order_id;
  if (taggedOrderId && taggedOrderId !== orderId) {
    console.error('verify-payment: metadata order mismatch', { paymentId, taggedOrderId, orderId });
    return fail('CONFLICT', 'That payment belongs to a different order.', 409, request);
  }

  // ---- settle, atomically and idempotently --------------------------------
  const { data: result, error: rpcError } = await admin.rpc('confirm_card_payment', {
    p_order_id: orderId,
    p_payment_id: payment.id,
    p_amount_minor: payment.amount,
    p_currency: payment.currency,
    p_provider_status: payment.status,
  });

  if (rpcError) {
    const mapped = mapDatabaseError(rpcError);
    return fail(mapped.code, mapped.message, mapped.status, request);
  }

  return ok(result, 200, request);
});
