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
