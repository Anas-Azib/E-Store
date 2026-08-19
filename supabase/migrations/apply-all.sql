-- ===========================================================================
-- techPlus — Row Level Security policies
--
-- With the Express API removed, RLS *is* the authorisation layer. Every rule
-- the server used to enforce now lives here, where it cannot be bypassed by
-- any client.
--
-- Idempotent: safe to run more than once.
-- Run in the Supabase SQL editor, then run 0002_functions.sql.
-- ===========================================================================

begin;

-- ---------------------------------------------------------------------------
-- Reset the policy set
--
-- This migration is authoritative: after it runs, the policies on these tables
-- are exactly the ones defined below and nothing else.
--
-- It has to be. Policies combine with OR, so a leftover rule from the original
-- schema cannot be "overridden" by a stricter one here — it is simply also
-- evaluated. One such leftover on `admin_users` referenced `admin_users`, which
-- made every authenticated read of that table fail with
-- "infinite recursion detected in policy for relation admin_users",
-- and with it the account page and the whole admin dashboard.
--
-- Only the fourteen tables this project owns are touched.
-- ---------------------------------------------------------------------------
do $reset$
declare
  r record;
begin
  for r in
    select schemaname, tablename, policyname
      from pg_policies
     where schemaname = 'public'
       and tablename in (
         'profiles', 'categories', 'products', 'product_images',
         'digital_products', 'digital_product_keys', 'addresses',
         'cart_items', 'orders', 'order_items', 'payments',
         'user_settings', 'admin_users', 'admin_actions'
       )
  loop
    execute format('drop policy if exists %I on %I.%I',
                   r.policyname, r.schemaname, r.tablename);
  end loop;
end
$reset$;

-- ---------------------------------------------------------------------------
-- Helper: is the caller a store administrator?
--
-- These are created ONLY if they do not already exist. Some projects already
-- ship an `is_admin()`; adding an overload with a defaulted argument would make
-- a bare `is_admin()` call ambiguous ("could not choose a best candidate
-- function"), so we never add a second signature and never overwrite yours.
--
-- Both take no arguments, so there is exactly one candidate for every call site
-- in this file.
-- ---------------------------------------------------------------------------

-- Clean up the ambiguous overload if a previous run of this migration added it.
drop function if exists public.is_admin(uuid);
drop function if exists public.is_super_admin(uuid);

-- `create or replace` keeps the existing signature, so any policy or view that
-- already calls `is_admin()` keeps working — but the body becomes SECURITY
-- DEFINER with a pinned search_path. That is what stops it re-entering RLS on
-- `admin_users` and recursing.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select exists (select 1 from public.admin_users a where a.user_id = auth.uid());
$fn$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select exists (
    select 1 from public.admin_users a
     where a.user_id = auth.uid() and a.role = 'super_admin'
  );
$fn$;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_super_admin() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere. Without this, policies are inert.
-- ---------------------------------------------------------------------------
alter table public.profiles              enable row level security;
alter table public.categories            enable row level security;
alter table public.products              enable row level security;
alter table public.product_images        enable row level security;
alter table public.digital_products      enable row level security;
alter table public.digital_product_keys  enable row level security;
alter table public.addresses             enable row level security;
alter table public.cart_items            enable row level security;
alter table public.orders                enable row level security;
alter table public.order_items           enable row level security;
alter table public.payments              enable row level security;
alter table public.user_settings         enable row level security;
alter table public.admin_users           enable row level security;
alter table public.admin_actions         enable row level security;

-- ---------------------------------------------------------------------------
-- CATALOGUE — world readable when active, administrator writable
-- ---------------------------------------------------------------------------

drop policy if exists "categories are public when active" on public.categories;
create policy "categories are public when active"
  on public.categories for select
  to anon, authenticated
  using (is_active or public.is_admin());

drop policy if exists "administrators write categories" on public.categories;
create policy "administrators write categories"
  on public.categories for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "products are public when active" on public.products;
create policy "products are public when active"
  on public.products for select
  to anon, authenticated
  using (is_active or public.is_admin());

drop policy if exists "administrators write products" on public.products;
create policy "administrators write products"
  on public.products for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "product images follow their product" on public.product_images;
create policy "product images follow their product"
  on public.product_images for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.products p
      where p.id = product_images.product_id
        and (p.is_active or public.is_admin())
    )
  );

drop policy if exists "administrators write product images" on public.product_images;
create policy "administrators write product images"
  on public.product_images for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Delivery type and redemption instructions are product copy, not secrets.
drop policy if exists "digital delivery metadata is public" on public.digital_products;
create policy "digital delivery metadata is public"
  on public.digital_products for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.products p
      where p.id = digital_products.product_id
        and (p.is_active or public.is_admin())
    )
  );

drop policy if exists "administrators write digital delivery" on public.digital_products;
create policy "administrators write digital delivery"
  on public.digital_products for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- DIGITAL KEYS — the one table that must never leak
--
-- There is deliberately NO policy for `anon`. A signed-in customer can read a
-- code only when all three hold: the key is attached to an order, that order is
-- theirs, and that order is paid. Everything else is administrator-only.
-- ---------------------------------------------------------------------------

drop policy if exists "buyers read their own paid codes" on public.digital_product_keys;
create policy "buyers read their own paid codes"
  on public.digital_product_keys for select
  to authenticated
  using (
    status = 'sold'
    and order_id is not null
    and exists (
      select 1 from public.orders o
      where o.id = digital_product_keys.order_id
        and o.user_id = auth.uid()
        and o.payment_status = 'paid'
    )
  );

drop policy if exists "administrators read all codes" on public.digital_product_keys;
create policy "administrators read all codes"
  on public.digital_product_keys for select
  to authenticated
  using (public.is_admin());

drop policy if exists "administrators write codes" on public.digital_product_keys;
create policy "administrators write codes"
  on public.digital_product_keys for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- CUSTOMER-OWNED DATA
-- ---------------------------------------------------------------------------

drop policy if exists "read own profile" on public.profiles;
create policy "read own profile"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "update own profile" on public.profiles;
create policy "update own profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists "insert own profile" on public.profiles;
create policy "insert own profile"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

drop policy if exists "own addresses" on public.addresses;
create policy "own addresses"
  on public.addresses for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "own cart" on public.cart_items;
create policy "own cart"
  on public.cart_items for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "own settings" on public.user_settings;
create policy "own settings"
  on public.user_settings for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- ORDERS — readable by their owner, written only through create_order()
--
-- Note there is no INSERT or UPDATE policy for customers. Orders are created
-- and modified exclusively by the SECURITY DEFINER functions in 0002, which is
-- what stops a client from inventing its own totals or flipping itself to paid.
-- ---------------------------------------------------------------------------

drop policy if exists "read own orders" on public.orders;
create policy "read own orders"
  on public.orders for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "administrators write orders" on public.orders;
create policy "administrators write orders"
  on public.orders for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "read own order items" on public.order_items;
create policy "read own order items"
  on public.order_items for select
  to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and (o.user_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists "read own payments" on public.payments;
create policy "read own payments"
  on public.payments for select
  to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = payments.order_id
        and (o.user_id = auth.uid() or public.is_admin())
    )
  );

-- ---------------------------------------------------------------------------
-- ADMINISTRATION
-- ---------------------------------------------------------------------------

-- A user may see their own admin row: that is how each app discovers whether to
-- offer the dashboard. It reveals nothing about anyone else.
--
-- Deliberately self-contained. `is_admin()` reads this table, so a policy here
-- that called it would recurse — this is the classic Supabase RLS trap. Keeping
-- the rule to a plain `auth.uid()` comparison also means the helper works
-- correctly whether or not it is SECURITY DEFINER.
--
-- There is no write policy: administrators are granted in the SQL editor, which
-- is the one place that action belongs. See supabase/policies.sql.
drop policy if exists "read own admin membership" on public.admin_users;
create policy "read own admin membership"
  on public.admin_users for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "super administrators manage admins" on public.admin_users;

drop policy if exists "administrators read the audit trail" on public.admin_actions;
create policy "administrators read the audit trail"
  on public.admin_actions for select
  to authenticated
  using (public.is_admin());

-- Entries are written by triggers and SECURITY DEFINER functions, never
-- directly by a client — so there is no INSERT policy here on purpose.

commit;

-- ---------------------------------------------------------------------------
-- Verification
--
-- This migration only ADDS policies; it does not remove any that already
-- existed. Policies combine with OR, so one leftover permissive rule could undo
-- a restrictive one here. Run this afterwards and read the list — in
-- particular, `digital_product_keys` must show no policy granted to `anon`.
--
--   select tablename, policyname, roles, cmd
--     from pg_policies
--    where schemaname = 'public'
--    order by tablename, policyname;
--
-- The dashboard's Settings screen performs the same check at runtime by trying
-- to read a code as a signed-out visitor.
-- ---------------------------------------------------------------------------

-- ===========================================================================
-- techPlus — server-side business logic, in the database
--
-- Everything privileged the Express API used to do now lives here as
-- SECURITY DEFINER functions. Two properties matter:
--
--   * A function body is one transaction. Checkout either completes entirely
--     or leaves nothing behind — no compensating rollback to get wrong.
--   * Clients call these by name and cannot reach the tables they write.
--     Prices, stock and key ownership are decided here, never by the browser.
--
-- Idempotent. Run after 0001_rls_policies.sql.
-- ===========================================================================

begin;

-- ---------------------------------------------------------------------------
-- Clear the way
--
-- `create or replace function` only replaces an *identical* signature. If this
-- project already has a function of the same name with different arguments, we
-- would end up with two candidates and every call would fail with
-- "could not choose a best candidate function". So any pre-existing version of
-- the names below is removed first, whatever its signature.
--
-- Only names this migration owns are listed. The triggers go first because they
-- depend on `log_catalog_change`.
-- ---------------------------------------------------------------------------
drop trigger if exists trg_log_product_change on public.products;
drop trigger if exists trg_log_category_change on public.categories;

do $cleanup$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as signature
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in (
         'create_order', 'cancel_order', 'admin_update_order',
         'admin_add_digital_keys', 'admin_set_key_status',
         'admin_delete_product', 'admin_delete_category',
         'sync_digital_stock', 'release_order_reservations',
         'record_admin_action', 'catalog_facets', 'log_catalog_change'
       )
  loop
    execute format('drop function if exists %s', r.signature);
  end loop;
end
$cleanup$;

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------

-- Digital availability is the number of unsold, enabled codes. Keeping
-- `stock_quantity` equal to it means the storefront never advertises a code
-- that cannot be delivered.
create or replace function public.sync_digital_stock(p_product_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_available integer;
begin
  select count(*) into v_available
  from public.digital_product_keys
  where product_id = p_product_id and status = 'available';

  update public.products
     set stock_quantity = v_available, updated_at = now()
   where id = p_product_id and product_type = 'digital';

  return v_available;
end;
$$;

-- Puts an order's reservations back: stock returns to the shelf, reserved codes
-- return to the pool. Sold codes are deliberately left alone.
create or replace function public.release_order_reservations(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.products p
     set stock_quantity = p.stock_quantity + oi.quantity,
         updated_at = now()
    from public.order_items oi
   where oi.order_id = p_order_id
     and oi.product_id = p.id;

  update public.digital_product_keys
     set status = 'available', order_id = null, sold_at = null
   where order_id = p_order_id
     and status = 'reserved';
end;
$$;

create or replace function public.record_admin_action(
  p_action text,
  p_target_type text default null,
  p_target_id uuid default null,
  p_details jsonb default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.admin_actions (admin_user_id, action, target_type, target_id, details)
  values (auth.uid(), p_action, p_target_type, p_target_id, p_details);
exception
  when others then
    -- Auditing must never break the operation it is recording.
    null;
end;
$$;

-- ---------------------------------------------------------------------------
-- CHECKOUT
--
-- The single most security-sensitive function in the project. Note what is NOT
-- a parameter: any price, subtotal, delivery fee or total. Those are read from
-- the products table and computed here.
-- ---------------------------------------------------------------------------
create or replace function public.create_order(
  p_payment_method text,
  p_address_id uuid default null,
  p_shipping jsonb default null,
  p_save_address boolean default false,
  p_direct jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user        uuid := auth.uid();
  v_order_id    uuid;
  v_subtotal    numeric(12,2) := 0;
  v_delivery    numeric(12,2) := 0;
  v_currency    text := 'SAR';
  v_physical    boolean := false;
  v_digital     boolean := false;
  v_type        text;
  v_lines       integer := 0;
  v_updated     integer;
  v_available   integer;
  v_reserved    integer;
  r             record;
  a             record;
  s_name text; s_phone text; s_country text; s_city text;
  s_district text; s_street text; s_building text; s_postal text;
begin
  if v_user is null then
    raise exception 'You need to sign in to place an order.' using errcode = 'PT401';
  end if;

  if p_payment_method not in ('card', 'cash') then
    raise exception 'That payment method is not supported.' using errcode = 'PT400';
  end if;

  -- 1. Resolve the lines: either a single Buy Now product, or the stored cart.
  create temporary table _order_lines on commit drop as
  select l.product_id, l.quantity
    from (
      select (p_direct->>'product_id')::uuid as product_id,
             greatest(1, least(20, coalesce((p_direct->>'quantity')::int, 1))) as quantity
       where p_direct is not null
      union all
      select ci.product_id, ci.quantity
        from public.cart_items ci
       where p_direct is null and ci.user_id = v_user
    ) l;

  select count(*) into v_lines from _order_lines;
  if v_lines = 0 then
    raise exception 'There is nothing to check out.' using errcode = 'PT422';
  end if;

  -- Every line must still resolve to a product. Without this a deleted product
  -- would quietly drop out of the joins below and surface as a confusing
  -- "stock changed" error instead of the real reason.
  if exists (
    select 1 from _order_lines l
     left join public.products p on p.id = l.product_id
     where p.id is null
  ) then
    raise exception 'An item in your cart is no longer available. Please review your cart.'
      using errcode = 'PT409';
  end if;

  -- 2. Validate availability and compute the authoritative totals.
  for r in
    select p.id, p.name, p.price, p.currency, p.product_type,
           p.stock_quantity, p.is_active, l.quantity
      from _order_lines l
      join public.products p on p.id = l.product_id
  loop
    if not r.is_active then
      raise exception '"%" is no longer available.', r.name using errcode = 'PT409';
    end if;

    if r.stock_quantity < r.quantity then
      if r.stock_quantity > 0 then
        raise exception 'Only % of "%" left in stock.', r.stock_quantity, r.name
          using errcode = 'PT410';
      else
        raise exception '"%" is out of stock.', r.name using errcode = 'PT410';
      end if;
    end if;

    if r.product_type = 'digital' then
      select count(*) into v_available
        from public.digital_product_keys
       where product_id = r.id and status = 'available';

      if v_available < r.quantity then
        raise exception '"%" has only % code(s) left.', r.name, v_available
          using errcode = 'PT411';
      end if;
      v_digital := true;
    else
      v_physical := true;
    end if;

    v_subtotal := v_subtotal + round(r.price * r.quantity, 2);
    v_currency := r.currency;
  end loop;

  -- 3. Delivery: a flat fee on anything physical, nothing on digital-only.
  v_delivery := case when v_physical then 10 else 0 end;
  v_type := case
              when v_physical and v_digital then 'mixed'
              when v_physical then 'physical'
              else 'digital'
            end;

  -- 4. Shipping details, required only when something has to be delivered.
  if v_physical then
    if p_address_id is not null then
      select * into a from public.addresses
       where id = p_address_id and user_id = v_user;
      if not found then
        raise exception 'That saved address could not be found.' using errcode = 'PT404';
      end if;
      s_name := a.full_name; s_phone := a.phone; s_country := a.country;
      s_city := a.city; s_district := a.district; s_street := a.street;
      s_building := a.building; s_postal := a.postal_code;

    elsif p_shipping is not null then
      s_name    := nullif(trim(p_shipping->>'full_name'), '');
      s_phone   := nullif(trim(p_shipping->>'phone'), '');
      s_country := nullif(trim(p_shipping->>'country'), '');
      s_city    := nullif(trim(p_shipping->>'city'), '');
      s_district:= nullif(trim(p_shipping->>'district'), '');
      s_street  := nullif(trim(p_shipping->>'street'), '');
      s_building:= nullif(trim(p_shipping->>'building'), '');
      s_postal  := nullif(trim(p_shipping->>'postal_code'), '');

      if s_name is null or s_phone is null or s_country is null
         or s_city is null or s_street is null then
        raise exception 'A complete delivery address is required.' using errcode = 'PT422';
      end if;

      if coalesce(p_save_address, false) then
        insert into public.addresses
          (user_id, full_name, phone, country, city, district, street, building, postal_code,
           is_default)
        values
          (v_user, s_name, s_phone, s_country, s_city, s_district, s_street, s_building, s_postal,
           not exists (select 1 from public.addresses where user_id = v_user));
      end if;
    else
      raise exception 'A delivery address is required for physical products.'
        using errcode = 'PT422';
    end if;
  end if;

  -- 5. Create the order from our own numbers.
  insert into public.orders (
    user_id, status, payment_method, payment_status,
    subtotal, delivery_fee, total, product_type,
    shipping_name, shipping_phone, shipping_country, shipping_city,
    shipping_district, shipping_street, shipping_building, shipping_postal_code
  ) values (
    v_user, 'pending', p_payment_method, 'pending',
    v_subtotal, v_delivery, round(v_subtotal + v_delivery, 2), v_type,
    s_name, s_phone, s_country, s_city, s_district, s_street, s_building, s_postal
  )
  returning id into v_order_id;

  -- 6. Snapshot the line items so history survives later product edits.
  insert into public.order_items
    (order_id, product_id, product_name, product_sku, unit_price, quantity)
  select v_order_id, p.id, p.name, p.sku, p.price, l.quantity
    from _order_lines l
    join public.products p on p.id = l.product_id;

  -- 7. Take the stock. The guard makes over-selling impossible: if a concurrent
  --    order got there first the row will not match and the count falls short.
  update public.products p
     set stock_quantity = p.stock_quantity - l.quantity,
         updated_at = now()
    from _order_lines l
   where p.id = l.product_id
     and p.stock_quantity >= l.quantity;

  get diagnostics v_updated = row_count;
  if v_updated < v_lines then
    raise exception 'Stock changed while you were checking out. Nothing was charged.'
      using errcode = 'PT410';
  end if;

  -- 8. Reserve one code per digital unit. SKIP LOCKED means two simultaneous
  --    buyers can never be handed the same code.
  for r in
    select l.product_id, l.quantity, p.name
      from _order_lines l
      join public.products p on p.id = l.product_id
     where p.product_type = 'digital'
  loop
    with picked as (
      select id
        from public.digital_product_keys
       where product_id = r.product_id
         and status = 'available'
       order by created_at
       limit r.quantity
       for update skip locked
    )
    update public.digital_product_keys k
       set status = 'reserved', order_id = v_order_id
      from picked
     where k.id = picked.id;

    get diagnostics v_reserved = row_count;
    if v_reserved < r.quantity then
      raise exception '"%" ran out of codes while you were checking out.', r.name
        using errcode = 'PT411';
    end if;
  end loop;

  -- 9. Record the payment intent. Nothing is captured here: with no gateway
  --    configured the order stays 'pending' and the UI says so.
  insert into public.payments (order_id, payment_method, amount, currency, status)
  values (v_order_id, p_payment_method, round(v_subtotal + v_delivery, 2), v_currency, 'pending');

  -- 10. The cart has become an order.
  if p_direct is null then
    delete from public.cart_items where user_id = v_user;
  end if;

  return v_order_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Customer order cancellation
-- ---------------------------------------------------------------------------
create or replace function public.cancel_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user  uuid := auth.uid();
  v_order public.orders;
begin
  if v_user is null then
    raise exception 'You need to sign in.' using errcode = 'PT401';
  end if;

  select * into v_order from public.orders where id = p_order_id and user_id = v_user;
  if not found then
    raise exception 'That order could not be found.' using errcode = 'PT404';
  end if;

  if v_order.payment_status = 'paid' then
    raise exception 'This order is already paid. Contact support for a refund.'
      using errcode = 'PT409';
  end if;

  if v_order.status not in ('pending', 'confirmed') then
    raise exception 'This order can no longer be cancelled.' using errcode = 'PT409';
  end if;

  perform public.release_order_reservations(p_order_id);

  update public.orders set status = 'cancelled', updated_at = now() where id = p_order_id;
  update public.payments set status = 'failed', updated_at = now()
   where order_id = p_order_id and status = 'pending';
end;
$$;

-- ---------------------------------------------------------------------------
-- Administration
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
  v_next     text;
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
    -- Confirming payment is what releases the codes to the buyer.
    if p_payment_status = 'paid' then
      update public.digital_product_keys
         set status = 'sold', sold_at = now()
       where order_id = p_order_id and status = 'reserved';
      get diagnostics v_released = row_count;

      if p_status is null and v_order.status = 'pending' then
        v_next := case when v_order.product_type = 'digital' then 'processing' else 'confirmed' end;
        update public.orders set status = v_next, updated_at = now() where id = p_order_id;
      end if;
    end if;

    update public.orders
       set payment_status = p_payment_status, updated_at = now()
     where id = p_order_id;

    update public.payments
       set status = p_payment_status,
           transaction_id = coalesce(nullif(trim(p_transaction_id), ''), transaction_id),
           updated_at = now()
     where order_id = p_order_id;

    perform public.record_admin_action(
      'ORDER_PAYMENT_STATUS_CHANGED', 'order', p_order_id,
      jsonb_build_object('from', v_order.payment_status, 'to', p_payment_status,
                         'released_keys', v_released)
    );
  end if;
end;
$$;

create or replace function public.admin_add_digital_keys(
  p_product_id uuid,
  p_codes text[]
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_type      text;
  v_submitted integer;
  v_added     integer;
begin
  if not public.is_admin() then
    raise exception 'Administrator access is required.' using errcode = 'PT403';
  end if;

  select product_type into v_type from public.products where id = p_product_id;
  if not found then
    raise exception 'That product could not be found.' using errcode = 'PT404';
  end if;
  if v_type <> 'digital' then
    raise exception 'Codes can only be added to digital products.' using errcode = 'PT400';
  end if;

  with cleaned as (
    select distinct trim(code) as code
      from unnest(p_codes) as code
     where length(trim(code)) >= 4
  ),
  inserted as (
    insert into public.digital_product_keys (product_id, code, status)
    select p_product_id, code, 'available' from cleaned
    on conflict (code) do nothing
    returning 1
  )
  select (select count(*) from cleaned), (select count(*) from inserted)
    into v_submitted, v_added;

  perform public.sync_digital_stock(p_product_id);
  perform public.record_admin_action(
    'DIGITAL_KEY_ADDED', 'product', p_product_id,
    jsonb_build_object('added', v_added, 'submitted', v_submitted)
  );

  return jsonb_build_object('added', v_added, 'skipped', v_submitted - v_added);
end;
$$;

create or replace function public.admin_set_key_status(p_key_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_key public.digital_product_keys;
begin
  if not public.is_admin() then
    raise exception 'Administrator access is required.' using errcode = 'PT403';
  end if;
  if p_status not in ('available', 'disabled') then
    raise exception 'A code can only be enabled or disabled.' using errcode = 'PT400';
  end if;

  select * into v_key from public.digital_product_keys where id = p_key_id;
  if not found then
    raise exception 'That code could not be found.' using errcode = 'PT404';
  end if;

  if v_key.status in ('sold', 'reserved') then
    raise exception 'This code is attached to an order and cannot be changed.'
      using errcode = 'PT409';
  end if;

  update public.digital_product_keys set status = p_status where id = p_key_id;
  perform public.sync_digital_stock(v_key.product_id);
  perform public.record_admin_action(
    case when p_status = 'disabled' then 'DIGITAL_KEY_DISABLED' else 'DIGITAL_KEY_ENABLED' end,
    'digital_key', p_key_id, jsonb_build_object('product_id', v_key.product_id)
  );
end;
$$;

-- Deletion refuses to damage history: a product that appears in an order, or
-- has codes attached to one, must be deactivated instead.
create or replace function public.admin_delete_product(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_product public.products;
  v_refs    integer;
begin
  if not public.is_super_admin() then
    raise exception 'This action requires a super administrator.' using errcode = 'PT403';
  end if;

  select * into v_product from public.products where id = p_product_id;
  if not found then
    raise exception 'That product could not be found.' using errcode = 'PT404';
  end if;

  select count(*) into v_refs from public.order_items where product_id = p_product_id;
  if v_refs > 0 then
    raise exception 'This product appears in % order(s). Deactivate it instead.', v_refs
      using errcode = 'PT409';
  end if;

  select count(*) into v_refs
    from public.digital_product_keys
   where product_id = p_product_id and status <> 'available';
  if v_refs > 0 then
    raise exception 'This product has sold or reserved codes. Deactivate it instead.'
      using errcode = 'PT409';
  end if;

  delete from public.digital_product_keys where product_id = p_product_id;
  delete from public.product_images     where product_id = p_product_id;
  delete from public.digital_products   where product_id = p_product_id;
  delete from public.cart_items         where product_id = p_product_id;
  delete from public.products           where id = p_product_id;

  perform public.record_admin_action(
    'PRODUCT_DELETED', 'product', p_product_id,
    jsonb_build_object('name', v_product.name, 'sku', v_product.sku)
  );
end;
$$;

create or replace function public.admin_delete_category(p_category_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count integer;
begin
  if not public.is_super_admin() then
    raise exception 'This action requires a super administrator.' using errcode = 'PT403';
  end if;

  select count(*) into v_count from public.products where category_id = p_category_id;
  if v_count > 0 then
    raise exception 'This category still contains % product(s).', v_count using errcode = 'PT409';
  end if;

  delete from public.categories where id = p_category_id;
  perform public.record_admin_action('CATEGORY_DELETED', 'category', p_category_id, null);
end;
$$;

-- ---------------------------------------------------------------------------
-- Audit trail for direct product / category writes
--
-- Administrators edit these tables directly under RLS, so the trail is kept by
-- a trigger rather than by the client — a client cannot choose not to log.
-- ---------------------------------------------------------------------------
create or replace function public.log_catalog_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_target text := tg_argv[0];
  v_action text;
begin
  if tg_op = 'INSERT' then
    v_action := upper(v_target) || '_CREATED';
  elsif tg_op = 'UPDATE' then
    if v_target = 'product' and new.is_active is distinct from old.is_active then
      v_action := case when new.is_active then 'PRODUCT_ACTIVATED' else 'PRODUCT_DEACTIVATED' end;
    elsif v_target = 'category' and new.is_active is distinct from old.is_active then
      v_action := case when new.is_active then 'CATEGORY_ACTIVATED' else 'CATEGORY_DEACTIVATED' end;
    else
      v_action := upper(v_target) || '_UPDATED';
    end if;
  else
    return coalesce(new, old);
  end if;

  -- Only log deliberate administrator edits, not the bookkeeping that checkout
  -- does to stock levels.
  if public.is_admin() then
    perform public.record_admin_action(
      v_action, v_target, new.id,
      jsonb_build_object('name', new.name)
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_log_product_change on public.products;
create trigger trg_log_product_change
  after insert or update on public.products
  for each row execute function public.log_catalog_change('product');

drop trigger if exists trg_log_category_change on public.categories;
create trigger trg_log_category_change
  after insert or update on public.categories
  for each row execute function public.log_catalog_change('category');

-- ---------------------------------------------------------------------------
-- Catalogue facets — brands and the price range, computed in the database
-- instead of shipping thousands of rows to the browser to reduce.
-- ---------------------------------------------------------------------------
create or replace function public.catalog_facets()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'brands', coalesce(
      (select jsonb_agg(distinct brand order by brand)
         from public.products where is_active and brand is not null), '[]'::jsonb),
    'price_range', jsonb_build_object(
      'min', coalesce((select floor(min(price)) from public.products where is_active), 0),
      'max', coalesce((select ceil(max(price)) from public.products where is_active), 0)
    )
  );
$$;

-- ---------------------------------------------------------------------------
-- Grants: callable by signed-in users; nothing privileged is open to `anon`.
-- ---------------------------------------------------------------------------
revoke all on function public.create_order(text, uuid, jsonb, boolean, jsonb) from public;
revoke all on function public.cancel_order(uuid) from public;
revoke all on function public.admin_update_order(uuid, text, text, text, text) from public;
revoke all on function public.admin_add_digital_keys(uuid, text[]) from public;
revoke all on function public.admin_set_key_status(uuid, text) from public;
revoke all on function public.admin_delete_product(uuid) from public;
revoke all on function public.admin_delete_category(uuid) from public;
revoke all on function public.release_order_reservations(uuid) from public;
revoke all on function public.sync_digital_stock(uuid) from public;
revoke all on function public.record_admin_action(text, text, uuid, jsonb) from public;

grant execute on function public.create_order(text, uuid, jsonb, boolean, jsonb) to authenticated;
grant execute on function public.cancel_order(uuid) to authenticated;
grant execute on function public.admin_update_order(uuid, text, text, text, text) to authenticated;
grant execute on function public.admin_add_digital_keys(uuid, text[]) to authenticated;
grant execute on function public.admin_set_key_status(uuid, text) to authenticated;
grant execute on function public.admin_delete_product(uuid) to authenticated;
grant execute on function public.admin_delete_category(uuid) to authenticated;
grant execute on function public.catalog_facets() to anon, authenticated;

commit;

-- ---------------------------------------------------------------------------
-- FINAL POLICY SET
--
-- The SQL editor shows the result of this last query. Read it: it is the
-- complete, authoritative list of what is now allowed on every table this
-- project owns.
--
-- What to look for:
--   * `digital_product_keys` must have NO row whose roles include `anon`
--   * `admin_users` must have exactly one policy, and its qual must be a plain
--     `auth.uid()` comparison with no reference back to admin_users
-- ---------------------------------------------------------------------------
select tablename, policyname, cmd, roles, qual
  from pg_policies
 where schemaname = 'public'
   and tablename in (
     'profiles', 'categories', 'products', 'product_images',
     'digital_products', 'digital_product_keys', 'addresses',
     'cart_items', 'orders', 'order_items', 'payments',
     'user_settings', 'admin_users', 'admin_actions'
   )
 order by tablename, policyname;
