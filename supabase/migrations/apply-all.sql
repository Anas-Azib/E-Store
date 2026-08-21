-- ===========================================================================
-- techPlus — complete database setup, in one file
--
-- GENERATED. Do not edit: it is the migrations concatenated in order by
--   npm run db:bundle
-- Edit the numbered files in supabase/migrations/ instead.
--
-- HOW TO USE
--   Supabase dashboard -> SQL Editor -> New query -> paste all of this -> Run.
--   Takes a few seconds. Safe to run more than once.
--
-- WHAT IT BUILDS
--   0000  the 14 tables, constraints, indexes, updated_at triggers, RLS on
--   0001  the RLS policies (authoritative — drops any pre-existing ones first)
--   0002  the SECURITY DEFINER functions (create_order, cancel_order, admin_*)
--   0003  the admin_users recursion fix
--   0005  Moyasar card settlement (service_role only)
--   0006  in-flight 3DS payments are pending, not failed
--
-- AFTERWARDS
--   1. Run supabase/seed.sql for the demo catalogue (optional).
--   2. Make yourself an admin — see docs/BUILD-PROMPT.md section 3.5.
-- ===========================================================================


-- ###########################################################################
-- 0000_schema.sql
-- ###########################################################################

-- ===========================================================================
-- techPlus — base schema
--
-- Creates the fourteen tables the store is built on, their constraints and
-- their indexes. Run this FIRST, on an empty project, then 0001, 0002, 0003,
-- 0005, 0006 in order (or paste `apply-all.sql`, which is all of them).
--
-- Row Level Security is switched on for every table here, before any policy
-- exists. That order matters: a table in the `public` schema is reachable
-- through PostgREST from the moment it is created, so enabling RLS in the same
-- statement block that creates it means the table is never briefly world-
-- readable. With RLS on and no policies, the table denies everything — the
-- correct failure mode. 0001 then adds the policies that open it up.
--
-- Idempotent: safe to run more than once.
-- ===========================================================================

begin;

-- `gen_random_uuid()` is core in PostgreSQL 13+, which every current Supabase
-- project runs. pgcrypto is requested anyway so the file also works on older
-- self-hosted instances.
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Shared trigger: keep `updated_at` honest
--
-- Doing this in the database rather than the client means a row's timestamp
-- cannot be wrong just because one code path forgot to set it.
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. profiles — the public half of an auth user
--
-- `id` is the auth user's id, not a separate key. Deleting the auth user
-- deletes the profile, and everything hanging off it, in one cascade.
--
-- Rows are created lazily by the app on first sign-in rather than by a trigger
-- on `auth.users`. A trigger there fails the whole signup if it errors; the
-- lazy upsert cannot, and it also repairs any account that predates this table.
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  email       text,
  phone       text,
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. categories
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  id           uuid primary key default gen_random_uuid(),
  name         text        not null,
  slug         text        not null unique,
  description  text,
  image_url    text,
  is_active    boolean     not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists categories_active_idx
  on public.categories (is_active);

-- ---------------------------------------------------------------------------
-- 3. products
--
-- `on delete restrict` on the category: deleting a category that still holds
-- products is a mistake, not a cascade. `admin_delete_category` surfaces that
-- as a readable error instead of silently destroying the catalogue.
--
-- `price` is numeric, never float. Money in binary floating point does not add
-- up, and this column is what the payment amount is checked against.
-- ---------------------------------------------------------------------------
create table if not exists public.products (
  id                 uuid primary key default gen_random_uuid(),
  category_id        uuid not null references public.categories (id) on delete restrict,
  name               text not null,
  slug               text not null unique,
  short_description  text,
  description        text,
  price              numeric(12, 2) not null check (price >= 0),
  currency           text not null default 'SAR',
  product_type       text not null check (product_type in ('physical', 'digital')),
  stock_quantity     integer not null default 0 check (stock_quantity >= 0),
  brand              text,
  sku                text not null unique,
  is_active          boolean not null default true,
  is_featured        boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists products_category_idx on public.products (category_id);
create index if not exists products_active_idx   on public.products (is_active);
create index if not exists products_featured_idx on public.products (is_featured) where is_featured;
create index if not exists products_type_idx     on public.products (product_type);

-- ---------------------------------------------------------------------------
-- 4. product_images
--
-- The partial unique index allows many images per product but at most one
-- flagged primary, so the card grid can never render two "main" images.
-- ---------------------------------------------------------------------------
create table if not exists public.product_images (
  id             uuid primary key default gen_random_uuid(),
  product_id     uuid not null references public.products (id) on delete cascade,
  image_url      text not null,
  alt_text       text,
  display_order  integer not null default 0,
  is_primary     boolean not null default false,
  created_at     timestamptz not null default now()
);

create index if not exists product_images_product_idx
  on public.product_images (product_id, display_order);

create unique index if not exists product_images_one_primary_idx
  on public.product_images (product_id) where is_primary;

-- ---------------------------------------------------------------------------
-- 5. digital_products — the extra fields a digital product needs
--
-- Keyed by `product_id`, so a product has either zero or one of these; there
-- is no separate id to get out of sync.
-- ---------------------------------------------------------------------------
create table if not exists public.digital_products (
  product_id     uuid primary key references public.products (id) on delete cascade,
  delivery_type  text not null check (delivery_type in ('key', 'code', 'credit', 'download')),
  instructions   text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 6. orders
--
-- Shipping details are copied onto the order rather than referenced from
-- `addresses`. An order is a historical record: editing or deleting a saved
-- address later must not silently rewrite where a past order was sent.
--
-- `delivery_fee` is stored, not recomputed at read time, for the same reason.
-- ---------------------------------------------------------------------------
create table if not exists public.orders (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references public.profiles (id) on delete cascade,
  status                text not null default 'pending'
                          check (status in ('pending', 'confirmed', 'processing',
                                            'shipped', 'delivered', 'cancelled', 'completed')),
  payment_method        text not null check (payment_method in ('card', 'cash')),
  payment_status        text not null default 'pending'
                          check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  subtotal              numeric(12, 2) not null check (subtotal >= 0),
  delivery_fee          numeric(12, 2) not null default 0 check (delivery_fee >= 0),
  total                 numeric(12, 2) not null check (total >= 0),
  product_type          text not null check (product_type in ('physical', 'digital', 'mixed')),
  shipping_name         text,
  shipping_phone        text,
  shipping_country      text,
  shipping_city         text,
  shipping_district     text,
  shipping_street       text,
  shipping_building     text,
  shipping_postal_code  text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index if not exists orders_user_idx    on public.orders (user_id, created_at desc);
create index if not exists orders_status_idx  on public.orders (status);
create index if not exists orders_created_idx on public.orders (created_at desc);

-- ---------------------------------------------------------------------------
-- 7. digital_product_keys — the inventory of activation codes
--
-- Note what this table does NOT have: a foreign key to `digital_products`.
-- Both tables hang off `products`, which is why PostgREST cannot embed one in
-- the other (`PGRST200`); the app fetches them separately and joins on
-- `product_id`.
--
-- `order_id` is `on delete set null` so cancelling an order returns the code to
-- stock instead of destroying it.
--
-- `code` is globally unique: the same key must never exist twice, in any
-- product, or it could be sold twice.
-- ---------------------------------------------------------------------------
create table if not exists public.digital_product_keys (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  code        text not null unique,
  status      text not null default 'available'
                check (status in ('available', 'reserved', 'sold', 'disabled')),
  order_id    uuid references public.orders (id) on delete set null,
  sold_at     timestamptz,
  created_at  timestamptz not null default now()
);

-- The index `create_order` relies on: find the next free code for a product
-- under `for update skip locked` without scanning sold stock.
create index if not exists digital_keys_available_idx
  on public.digital_product_keys (product_id, status);

create index if not exists digital_keys_order_idx
  on public.digital_product_keys (order_id) where order_id is not null;

-- ---------------------------------------------------------------------------
-- 8. addresses
--
-- The partial unique index enforces at most one default address per user in
-- the database, so a race between two tabs cannot produce two.
-- ---------------------------------------------------------------------------
create table if not exists public.addresses (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  full_name    text not null,
  phone        text not null,
  country      text not null,
  city         text not null,
  district     text,
  street       text not null,
  building     text,
  postal_code  text,
  is_default   boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists addresses_user_idx on public.addresses (user_id);

create unique index if not exists addresses_one_default_idx
  on public.addresses (user_id) where is_default;

-- ---------------------------------------------------------------------------
-- 9. cart_items
--
-- One row per product per user — adding the same product twice increments the
-- quantity instead of creating a second line.
-- ---------------------------------------------------------------------------
create table if not exists public.cart_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  product_id  uuid not null references public.products (id) on delete cascade,
  quantity    integer not null default 1 check (quantity > 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, product_id)
);

create index if not exists cart_items_user_idx on public.cart_items (user_id);

-- ---------------------------------------------------------------------------
-- 10. order_items
--
-- `product_name`, `product_sku` and `unit_price` are snapshots. A price change
-- or a deleted product must not rewrite what a customer already paid, which is
-- also why `product_id` is nullable and `on delete set null`.
-- ---------------------------------------------------------------------------
create table if not exists public.order_items (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders (id) on delete cascade,
  product_id    uuid references public.products (id) on delete set null,
  product_name  text not null,
  product_sku   text,
  unit_price    numeric(12, 2) not null check (unit_price >= 0),
  quantity      integer not null check (quantity > 0),
  created_at    timestamptz not null default now()
);

create index if not exists order_items_order_idx   on public.order_items (order_id);
create index if not exists order_items_product_idx on public.order_items (product_id);

-- ---------------------------------------------------------------------------
-- 11. payments
--
-- `transaction_id` is the provider's payment id (Moyasar). 0005 adds a partial
-- unique index on it, which is the hard stop against a replayed callback
-- settling the same order twice.
-- ---------------------------------------------------------------------------
create table if not exists public.payments (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.orders (id) on delete cascade,
  payment_method  text not null check (payment_method in ('card', 'cash')),
  transaction_id  text,
  amount          numeric(12, 2) not null check (amount >= 0),
  currency        text not null default 'SAR',
  status          text not null default 'pending'
                    check (status in ('pending', 'paid', 'failed', 'refunded')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists payments_order_idx on public.payments (order_id);

-- ---------------------------------------------------------------------------
-- 12. user_settings
-- ---------------------------------------------------------------------------
create table if not exists public.user_settings (
  user_id        uuid primary key references public.profiles (id) on delete cascade,
  notifications  boolean not null default true,
  theme          text not null default 'system' check (theme in ('light', 'dark', 'system')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 13. admin_users
--
-- Membership of this table IS the admin grant. Nothing else confers it, and no
-- policy on any other table may test admin rights by selecting from here
-- directly — that is what caused the `42P17` recursion. Use `is_admin()`,
-- which is SECURITY DEFINER and therefore bypasses RLS on this table.
-- ---------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  role        text not null default 'admin' check (role in ('admin', 'super_admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 14. admin_actions — append-only audit trail
-- ---------------------------------------------------------------------------
create table if not exists public.admin_actions (
  id             uuid primary key default gen_random_uuid(),
  admin_user_id  uuid not null references public.admin_users (user_id) on delete cascade,
  action         text not null,
  target_type    text,
  target_id      text,
  details        jsonb,
  created_at     timestamptz not null default now()
);

create index if not exists admin_actions_created_idx on public.admin_actions (created_at desc);
create index if not exists admin_actions_admin_idx   on public.admin_actions (admin_user_id);

-- ---------------------------------------------------------------------------
-- `updated_at` triggers
-- ---------------------------------------------------------------------------
do $triggers$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'categories', 'products', 'digital_products', 'addresses',
    'cart_items', 'orders', 'payments', 'user_settings', 'admin_users'
  ]
  loop
    execute format('drop trigger if exists trg_%1$s_updated_at on public.%1$I', t);
    execute format(
      'create trigger trg_%1$s_updated_at before update on public.%1$I
         for each row execute function public.set_updated_at()', t);
  end loop;
end
$triggers$;

-- ---------------------------------------------------------------------------
-- Deny-by-default until 0001 runs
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

commit;

-- Verify: expect 14 rows, every one with rowsecurity = true.
--   select tablename, rowsecurity
--     from pg_tables
--    where schemaname = 'public'
--    order by tablename;


-- ###########################################################################
-- 0001_rls_policies.sql
-- ###########################################################################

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


-- ###########################################################################
-- 0002_functions.sql
-- ###########################################################################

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


-- ###########################################################################
-- 0003_fix_admin_users_recursion.sql
-- ###########################################################################

-- ===========================================================================
-- Fix: "infinite recursion detected in policy for relation admin_users"
--
-- Run this on its own. It is small and self-contained on purpose: if the large
-- migration aborted partway, this still succeeds.
--
-- The cause: a policy on `admin_users` that queries `admin_users` (usually via
-- a non-SECURITY-DEFINER `is_admin()`). Policies combine with OR, so adding a
-- safe policy alongside it does not help — Postgres evaluates both.
--
-- The last statement prints the result. Paste that output back.
-- ===========================================================================

-- 1. Remove every policy currently on admin_users, whatever it is called.
do $$
declare
  r record;
begin
  for r in
    select policyname
      from pg_policies
     where schemaname = 'public' and tablename = 'admin_users'
  loop
    execute format('drop policy if exists %I on public.admin_users', r.policyname);
  end loop;
end
$$;

-- 2. One policy, and it cannot recurse: no function call, no subquery on
--    admin_users, just a comparison against the caller's own id. Seeing your
--    own row is all either app needs in order to know you are an administrator.
alter table public.admin_users enable row level security;

create policy "read own admin membership"
  on public.admin_users for select
  to authenticated
  using (user_id = auth.uid());

-- 3. Make is_admin() safe for every *other* table's policies. SECURITY DEFINER
--    means it reads admin_users as the owner, so it never re-enters RLS.
--    `create or replace` keeps the existing signature, so anything already
--    calling it keeps working.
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

-- 4. Show the result. Expect exactly one row:
--      read own admin membership | SELECT | {authenticated} | (user_id = auth.uid())
select policyname, cmd, roles, qual
  from pg_policies
 where schemaname = 'public' and tablename = 'admin_users'
 order by policyname;


-- ###########################################################################
-- 0005_moyasar_payments.sql
-- ###########################################################################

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


-- ###########################################################################
-- 0006_payment_pending_state.sql
-- ###########################################################################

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
