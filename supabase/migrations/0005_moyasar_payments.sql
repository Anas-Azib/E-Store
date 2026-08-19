-- ===========================================================================
-- Moyasar card payments
--
-- The rule this file enforces: an order becomes `paid` only when a trusted
-- server has fetched the payment from Moyasar with the SECRET key and the
-- amount, currency and status all match what the database already believes.
--
-- `confirm_card_payment` is therefore granted to `service_role` ONLY. A signed-in
-- customer cannot call it, so no browser can mark its own order paid.
--
-- Idempotent. Run after 0002_functions.sql.
-- ===========================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. One Moyasar payment can settle at most one order.
--
-- This is the last line of defence against a replayed callback: even if two
-- requests race past every application check, the second insert of the same
-- provider payment id cannot land.
-- ---------------------------------------------------------------------------
create unique index if not exists payments_transaction_id_key
  on public.payments (transaction_id)
  where transaction_id is not null;

-- ---------------------------------------------------------------------------
-- 2. The "an order just got paid" transition, in one place.
--
-- Previously this lived inline in admin_update_order. Card settlement needs the
-- identical behaviour, so it is factored out rather than copied: releasing the
-- reserved digital codes and advancing the order must never drift between the
-- two paths.
-- ---------------------------------------------------------------------------
create or replace function public.apply_paid_transition(p_order_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order    public.orders;
  v_released integer := 0;
  v_next     text;
begin
  select * into v_order from public.orders where id = p_order_id;
  if not found then
    raise exception 'That order could not be found.' using errcode = 'PT404';
  end if;

  -- A reserved code becomes the buyer's only at this moment.
  update public.digital_product_keys
     set status = 'sold', sold_at = now()
   where order_id = p_order_id and status = 'reserved';
  get diagnostics v_released = row_count;

  if v_order.status = 'pending' then
    v_next := case when v_order.product_type = 'digital' then 'processing' else 'confirmed' end;
    update public.orders set status = v_next, updated_at = now() where id = p_order_id;
  end if;

  return v_released;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Settle a card payment.
--
-- Every argument is a fact the caller has already verified against Moyasar.
-- This function re-checks all of them against its own data before acting,
-- because a compromised caller is exactly what the checks are for.
--
-- Returns one of:
--   {"outcome":"paid",         "released_keys":n, "order_id":…, "total":…}
--   {"outcome":"already_paid", "released_keys":0, …}   -- replayed callback
--   {"outcome":"failed",       "reason":"…"}           -- declined / not paid
-- ---------------------------------------------------------------------------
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

  -- Serialise concurrent callbacks for this order: a duplicate arriving at the
  -- same moment waits here and then sees the settled state below.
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
      -- A *different* payment for an order that is already settled. Never
      -- silently overwrite: this needs a human.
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

  -- ---- the money has to match, exactly ------------------------------------
  -- Integer arithmetic only: `total` is NUMERIC(12,2), so scaling by 100 and
  -- rounding is exact. No floating point is involved anywhere in this path.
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

  -- ---- anything other than a settled payment is a failure ------------------
  if p_provider_status is distinct from 'paid' then
    update public.payments
       set status = 'failed', transaction_id = p_payment_id, updated_at = now()
     where id = v_payment.id;
    update public.orders
       set payment_status = 'failed', updated_at = now()
     where id = p_order_id;

    -- The order itself stays `pending` so the customer can try again.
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

-- ---------------------------------------------------------------------------
-- 4. Reuse the shared transition in the admin path too, so the two can never
--    disagree about what "paid" does.
-- ---------------------------------------------------------------------------
create or replace function public.admin_update_order(
  p_order_id uuid,
  p_status text default null,
  p_payment_status text default null,
  p_transaction_id text default null,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order    public.orders;
  v_allowed  text[];
  v_released integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Administrator access is required.' using errcode = 'PT403';
  end if;

  select * into v_order from public.orders where id = p_order_id;
  if not found then
    raise exception 'That order could not be found.' using errcode = 'PT404';
  end if;

  if p_status is not null and p_status <> v_order.status then
    v_allowed := case v_order.status
      when 'pending'    then array['confirmed','processing','cancelled']
      when 'confirmed'  then array['processing','shipped','cancelled']
      when 'processing' then array['shipped','completed','cancelled']
      when 'shipped'    then array['delivered','cancelled']
      when 'delivered'  then array['completed']
      else array[]::text[]
    end;

    if not (p_status = any (v_allowed)) then
      raise exception 'An order that is "%" cannot move to "%".', v_order.status, p_status
        using errcode = 'PT409';
    end if;

    if p_status = 'cancelled' then
      perform public.release_order_reservations(p_order_id);
    end if;

    update public.orders set status = p_status, updated_at = now() where id = p_order_id;

    perform public.record_admin_action(
      'ORDER_STATUS_CHANGED', 'order', p_order_id,
      jsonb_build_object('from', v_order.status, 'to', p_status, 'note', p_note)
    );
  end if;

  if p_payment_status is not null and p_payment_status <> v_order.payment_status then
    update public.orders
       set payment_status = p_payment_status, updated_at = now()
     where id = p_order_id;

    if p_payment_status = 'paid' then
      v_released := public.apply_paid_transition(p_order_id);
    end if;

    update public.payments
       set status = p_payment_status,
           transaction_id = coalesce(nullif(trim(p_transaction_id), ''), transaction_id),
           updated_at = now()
     where order_id = p_order_id;

    perform public.record_admin_action(
      'ORDER_PAYMENT_STATUS_CHANGED', 'order', p_order_id,
      jsonb_build_object('from', v_order.payment_status, 'to', p_payment_status,
                         'released_keys', v_released,
                         'transaction_id', nullif(trim(p_transaction_id), ''))
    );
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Grants
--
-- The important line is the REVOKE. `confirm_card_payment` is reachable only by
-- `service_role`, which lives exclusively in the Supabase Edge Function that
-- holds the Moyasar secret key. No browser session can invoke it.
-- ---------------------------------------------------------------------------
revoke all on function public.confirm_card_payment(uuid, text, integer, text, text)
  from public, anon, authenticated;
grant execute on function public.confirm_card_payment(uuid, text, integer, text, text)
  to service_role;

revoke all on function public.apply_paid_transition(uuid) from public, anon, authenticated;
grant execute on function public.apply_paid_transition(uuid) to service_role;

commit;

-- Verification --------------------------------------------------------------
-- `authenticated` must NOT appear for confirm_card_payment:
--
--   select p.proname, r.rolname, has_function_privilege(r.rolname, p.oid, 'EXECUTE') as can_call
--     from pg_proc p
--     cross join (values ('anon'),('authenticated'),('service_role')) as r(rolname)
--    where p.proname in ('confirm_card_payment','apply_paid_transition')
--    order by p.proname, r.rolname;
