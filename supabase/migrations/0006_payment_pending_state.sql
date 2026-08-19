-- ===========================================================================
-- Fix: an in-flight payment must not be recorded as a failure
--
-- `confirm_card_payment` treated every non-`paid` status as a failure. Moyasar
-- has eight statuses, and `initiated` means "still being processed" — which is
-- exactly what a 3-D Secure payment can report in the moment the customer is
-- redirected back, before the authorisation settles.
--
-- The old behaviour marked such an order `failed`, so a payment that was about
-- to succeed was written off. The webhook would later correct it, but the
-- customer had already been shown a failure.
--
-- Statuses, and what they mean here:
--   paid, captured      -> settled
--   initiated           -> still in flight; leave the order alone and retry
--   authorized, verified-> authorised, not captured; treat as in flight
--   failed, voided      -> genuine failure
--   refunded            -> was paid, then refunded; not a settlement
--
-- Idempotent. Run after 0005_moyasar_payments.sql.
-- ===========================================================================

begin;

create or replace function public.confirm_card_payment(
  p_order_id       uuid,
  p_payment_id     text,
  p_amount_minor   integer,
  p_currency       text,
  p_provider_status text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order          public.orders;
  v_payment        public.payments;
  v_expected_minor integer;
  v_released       integer := 0;
begin
  if p_payment_id is null or length(trim(p_payment_id)) = 0 then
    raise exception 'A payment reference is required.' using errcode = 'PT400';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'That order could not be found.' using errcode = 'PT404';
  end if;

  select * into v_payment from public.payments where order_id = p_order_id limit 1;
  if not found then
    raise exception 'That order has no payment record.' using errcode = 'PT404';
  end if;

  -- ---- idempotency -------------------------------------------------------
  if v_order.payment_status = 'paid' then
    if v_payment.transaction_id is distinct from p_payment_id then
      raise exception 'This order was already paid by another transaction.'
        using errcode = 'PT409';
    end if;
    return jsonb_build_object(
      'outcome', 'already_paid',
      'order_id', p_order_id,
      'payment_id', p_payment_id,
      'released_keys', 0,
      'total', v_order.total,
      'currency', v_payment.currency
    );
  end if;

  -- ---- still in flight: record nothing, ask the caller to come back -------
  -- Deliberately before the amount check: an unfinished payment may not yet
  -- carry its final amount, and it is not a failure either way.
  if p_provider_status in ('initiated', 'authorized', 'verified') then
    return jsonb_build_object(
      'outcome', 'pending',
      'order_id', p_order_id,
      'payment_id', p_payment_id,
      'provider_status', p_provider_status
    );
  end if;

  -- ---- the money has to match, exactly ------------------------------------
  v_expected_minor := (round(v_order.total * 100))::integer;

  if p_amount_minor is distinct from v_expected_minor then
    update public.payments
       set status = 'failed', transaction_id = p_payment_id, updated_at = now()
     where id = v_payment.id;
    update public.orders
       set payment_status = 'failed', updated_at = now()
     where id = p_order_id;

    raise exception 'Payment amount % does not match the order total %.',
                    p_amount_minor, v_expected_minor
      using errcode = 'PT412';
  end if;

  if upper(coalesce(p_currency, '')) is distinct from upper(v_payment.currency) then
    update public.payments
       set status = 'failed', transaction_id = p_payment_id, updated_at = now()
     where id = v_payment.id;
    update public.orders
       set payment_status = 'failed', updated_at = now()
     where id = p_order_id;

    raise exception 'Payment currency % does not match the order currency %.',
                    p_currency, v_payment.currency
      using errcode = 'PT412';
  end if;

  -- ---- genuine failure ----------------------------------------------------
  if p_provider_status not in ('paid', 'captured') then
    update public.payments
       set status = 'failed', transaction_id = p_payment_id, updated_at = now()
     where id = v_payment.id;
    update public.orders
       set payment_status = 'failed', updated_at = now()
     where id = p_order_id;

    return jsonb_build_object(
      'outcome', 'failed',
      'order_id', p_order_id,
      'payment_id', p_payment_id,
      'reason', coalesce(p_provider_status, 'unknown')
    );
  end if;

  -- ---- settle -------------------------------------------------------------
  update public.payments
     set status = 'paid',
         transaction_id = p_payment_id,
         payment_method = 'card',
         updated_at = now()
   where id = v_payment.id;

  update public.orders
     set payment_status = 'paid', payment_method = 'card', updated_at = now()
   where id = p_order_id;

  v_released := public.apply_paid_transition(p_order_id);

  return jsonb_build_object(
    'outcome', 'paid',
    'order_id', p_order_id,
    'payment_id', p_payment_id,
    'released_keys', v_released,
    'total', v_order.total,
    'currency', v_payment.currency
  );
end;
$$;

revoke all on function public.confirm_card_payment(uuid, text, integer, text, text)
  from public, anon, authenticated;
grant execute on function public.confirm_card_payment(uuid, text, integer, text, text)
  to service_role;

commit;
