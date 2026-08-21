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
