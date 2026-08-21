# techPlus — full build prompt

Give this file to a capable coding agent to reproduce the project end to end.
It encodes the target architecture, the exact database to create, the API keys
to obtain, *and* the specific traps that cost time the first time round.
Sections marked **PITFALL** are not theoretical — each one is a bug that
actually happened. Read them before writing the relevant code.

---

## 1. Role and objective

You are a senior full-stack, UI/UX, database and DevOps engineer. Build a
production-quality e-commerce store called **techPlus** selling technology
products, both physical (CPUs, GPUs, RAM, motherboards, storage, PSUs, cases,
cooling) and digital (Windows/software keys, game keys, gift cards, store
credit, discount cards).

Build the real application. No mock data layers, no placeholder business logic,
no UI that pretends something happened.

---

## 2. Architecture — read this before anything else

**There is no application server.**

| Concern | Where it lives |
| --- | --- |
| Data, auth, authorization | Supabase (Postgres + RLS + Auth) |
| Privileged business logic | Postgres `SECURITY DEFINER` functions |
| Secret-holding server code | Supabase Edge Functions (Deno) |
| Frontend hosting | Vercel — **static assets only** |

Do **not** create an Express/Node API. Do not deploy anything to Render. The
browser talks to Supabase directly; Row Level Security is the authorization
layer, and money/stock/key operations are database functions the browser can
invoke by name but cannot inspect or bypass.

Rationale: a single tier removes an entire class of drift between "what the API
believes" and "what the database enforces", and a Postgres function body is one
transaction — checkout cannot half-succeed and need compensating rollback.

### Monorepo layout (Turborepo + npm workspaces)

```
apps/
  web/          storefront   (React 19 + Vite 7 + GSAP 3 + React Router 7)
  admin/        dashboard    (same stack, distinct UX)
packages/
  types/        DB types, RPC signatures, Zod schemas, constants
  utils/        money maths, formatting, AppError, helpers
  database/     Supabase client factories + shared query layer (`/api`)
  ui/           design system: tokens, components, hooks
  config/       shared tsconfig bases
supabase/
  migrations/   schema, RLS policies, functions, triggers
  functions/    Edge Functions
scripts/        catalogue data, seeding, placeholders, verification
```

`packages/database/api` is the point of the monorepo: both apps run the *same*
query code rather than two drifting copies.

**Strict TypeScript everywhere.** `noUncheckedIndexedAccess`, `strict`,
`verbatimModuleSyntax`. Avoid `any`.

Stack: React 19, TypeScript (strict), Vite 7, GSAP 3 (+ ScrollTrigger),
React Router 7, Supabase JS v2, Zod, Lucide icons, date-fns.

---

## 3. Database — build it from scratch

You cannot execute DDL over PostgREST, so **you write the SQL and the user
pastes it**. Produce these files, then give the user the numbered runbook below.

```
supabase/migrations/0000_schema.sql        tables, constraints, indexes, RLS on
supabase/migrations/0001_rls_policies.sql  the policies
supabase/migrations/0002_functions.sql     SECURITY DEFINER business logic
supabase/migrations/0003_fix_admin_users_recursion.sql
supabase/migrations/0005_moyasar_payments.sql
supabase/migrations/0006_payment_pending_state.sql
supabase/migrations/apply-all.sql          all of the above concatenated
supabase/seed.sql                          demo catalogue
```

Every file must be **idempotent** — the user will run them more than once.
Generate `apply-all.sql` with a script (`npm run db:bundle`) rather than by
hand, so a migration edit cannot fail to reach the bundle.

### 3.1 Runbook the user follows

1. **Create the project.** [supabase.com/dashboard](https://supabase.com/dashboard)
   → New project. Pick a region near the customers; for Saudi Arabia,
   Frankfurt (`eu-central-1`) or Bahrain if offered. Save the database password
   somewhere safe — it is shown once and is not any of the API keys.
2. **Create the schema.** SQL Editor → New query → paste **all** of
   `supabase/migrations/apply-all.sql` → Run. A few seconds. Expect
   *"Success. No rows returned"*.
3. **Verify.** Run:
   ```sql
   select tablename, rowsecurity from pg_tables
    where schemaname = 'public' order by tablename;
   ```
   Expect 14 rows, `rowsecurity = true` on every one. If any row says `false`,
   stop — that table is world-readable through the API.
4. **Seed the catalogue** (optional but recommended): paste `supabase/seed.sql`
   → Run.
5. **Create your account** in the running app (or Dashboard →
   Authentication → Users → Add user).
6. **Make yourself an admin** — see 3.5.
7. **Auth settings** — see 3.6.

### 3.2 Step 1 — the schema

This is `0000_schema.sql`. Fourteen tables. Paste as-is.

Two things to note before reading it. RLS is enabled **in the same file that
creates the tables**, before any policy exists: a table in `public` is reachable
through PostgREST the moment it exists, so enabling RLS later leaves a window
where it is world-readable. With RLS on and no policies, a table denies
everything — the correct failure mode. And `digital_product_keys` has **no**
foreign key to `digital_products`; both hang off `products`, which is why
PostgREST refuses to embed one in the other (`PGRST200`) and the app must fetch
them separately and join on `product_id`.

```sql

begin;

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  email       text,
  phone       text,
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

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

create table if not exists public.digital_products (
  product_id     uuid primary key references public.products (id) on delete cascade,
  delivery_type  text not null check (delivery_type in ('key', 'code', 'credit', 'download')),
  instructions   text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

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

create index if not exists digital_keys_available_idx
  on public.digital_product_keys (product_id, status);

create index if not exists digital_keys_order_idx
  on public.digital_product_keys (order_id) where order_id is not null;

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

create table if not exists public.user_settings (
  user_id        uuid primary key references public.profiles (id) on delete cascade,
  notifications  boolean not null default true,
  theme          text not null default 'system' check (theme in ('light', 'dark', 'system')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.admin_users (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  role        text not null default 'admin' check (role in ('admin', 'super_admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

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
```

Enums are `text` + `CHECK`, not Postgres `enum` types — adding a value to a
`CHECK` is one `ALTER`, whereas `ALTER TYPE ... ADD VALUE` cannot run inside a
transaction with other statements. Money is `numeric(12,2)`, never float.

| Column | Allowed values |
| --- | --- |
| `products.product_type` | `physical \| digital` |
| `orders.status` | `pending \| confirmed \| processing \| shipped \| delivered \| cancelled \| completed` |
| `orders.payment_status` | `pending \| paid \| failed \| refunded` |
| `orders.product_type` | `physical \| digital \| mixed` |
| `payments.status` | `pending \| paid \| failed \| refunded` |
| `digital_product_keys.status` | `available \| reserved \| sold \| disabled` |
| `digital_products.delivery_type` | `key \| code \| credit \| download` |
| `user_settings.theme` | `light \| dark \| system` |
| `admin_users.role` | `admin \| super_admin` |

Business rules the schema encodes:

- Supabase Auth owns identity. Never build a password system. `profiles.id`
  **is** the auth user id.
- `profiles` rows are created lazily by the app on first sign-in, not by a
  trigger on `auth.users`. A trigger there fails the entire signup if it errors;
  a lazy upsert cannot, and it also repairs accounts that predate the table.
- `order_items` stores **snapshots** (`product_name`, `product_sku`,
  `unit_price`), and `orders` stores shipping fields inline rather than
  referencing `addresses`. An order is history: editing a product or deleting a
  saved address must not rewrite it.
- Delivery fee: **flat 10 SAR** on any order containing a physical product,
  **0 SAR** digital-only. Mixed pays 10. Computed in `create_order`, never by
  the client.
- `payments.transaction_id` holds the provider's payment id. Do not add a
  column for it.

### 3.3 Step 2 — RLS policies (`0001_rls_policies.sql`)

**PITFALL 1 — policies combine with OR, so a migration that only *adds* is not
authoritative.** Begin the file by dropping every existing policy on the
fourteen tables in a `DO` loop over `pg_policies`, then create exactly the set
below. Otherwise a leftover rule from an earlier attempt is still evaluated and
cannot be tightened by anything you write.

**PITFALL 2 — recursion (`42P17`).** A policy on `admin_users` that selects from
`admin_users` recurses and takes down every authenticated read of the table —
which means the account page and the whole admin dashboard. The admin test must
be a `SECURITY DEFINER` function with a pinned `search_path`, so it bypasses
RLS rather than re-entering it. The policy on `admin_users` itself must be the
plain `user_id = auth.uid()`.

**PITFALL 3 — function overloads (`42725`).** If a project already has
`is_admin()`, adding `is_admin(uuid default null)` makes every bare
`is_admin()` call ambiguous. Define the zero-argument form only, with
`CREATE OR REPLACE`, and `DROP FUNCTION IF EXISTS public.is_admin(uuid)` first.

The policy set:

| Table | anon | authenticated | admin |
| --- | --- | --- | --- |
| `categories`, `products`, `product_images`, `digital_products` | read where active | read where active | full |
| `digital_product_keys` | **none** | **only codes on their own paid order** | full |
| `profiles`, `user_settings`, `addresses`, `cart_items` | none | own rows only | read |
| `orders`, `order_items`, `payments` | none | own rows, read-only | full |
| `admin_users`, `admin_actions` | none | own row only | full |

Writes to `orders`, `order_items`, `payments`, `digital_product_keys` and
`products.stock_quantity` have **no** policy for `authenticated` at all. They
happen only inside the functions in 3.4.

### 3.4 Step 3 — business logic (`0002_functions.sql`)

`SECURITY DEFINER`, `set search_path = public, pg_temp` on every one. This is
the only way a client writes an order, moves stock or touches a key.

- `create_order(p_payment_method, p_address_id, p_shipping, p_save_address)` —
  reads the caller's cart server-side, recomputes every price and the delivery
  fee from the database, decrements stock with a guarded
  `UPDATE ... WHERE stock_quantity >= quantity`, reserves digital codes with
  `SELECT ... FOR UPDATE SKIP LOCKED`, writes the order, items and a pending
  payment, clears the cart. One transaction.
- `cancel_order` — returns stock and releases reserved codes.
- `admin_update_order`, `admin_add_digital_keys`, `admin_set_key_status`,
  `admin_delete_product`, `admin_delete_category` — all gated on `is_admin()`
  and all writing `admin_actions`.
- `sync_digital_stock`, `catalog_facets`, `is_admin`, `is_super_admin`.

**Never accept an amount, total or price from the client.** Take ids and
quantities; compute money in SQL.

**PITFALL 4 — `SKIP LOCKED` without it.** Two simultaneous checkouts for the
last copy of a key will both read it as available under plain `SELECT`. Reserve
with `FOR UPDATE SKIP LOCKED` and guard stock in the `UPDATE`'s `WHERE`.

### 3.5 Step 4 — the first admin

There is no bootstrap path in the UI, by design. After the user has signed up:

```sql
insert into public.admin_users (user_id, role)
select id, 'super_admin' from auth.users where email = 'you@example.com'
on conflict (user_id) do update set role = 'super_admin';
```

Verify with `select public.is_admin();` while signed in as that user.

### 3.6 Step 5 — Auth settings

Dashboard → **Authentication → URL Configuration**:

- **Site URL**: the deployed storefront origin.
- **Redirect URLs**: add every origin that will sign in — the storefront, the
  admin app, and `http://localhost:5173` / `http://localhost:5174` for
  development. Sign-in redirects fail silently against origins not listed here.

Dashboard → **Authentication → Providers → Email**: decide on "Confirm email".
With it on, `signUp` returns no session and the UI must say "check your inbox"
rather than pretending the user is signed in.

---

## 4. API keys — what you need and where each one goes

Six values. Four are obtained, two are generated. The single rule that governs
all of them: **anything a browser can read is public.** Minified, obfuscated or
loaded at runtime makes no difference.

| Key | Where you get it | Where it goes | Browser? |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | Supabase → Project Settings → **API** → Project URL | Vercel (both apps), `apps/*/.env` | yes |
| `VITE_SUPABASE_ANON_KEY` | same page → **anon / public** | Vercel (both apps), `apps/*/.env` | yes — safe, RLS governs it |
| `SUPABASE_SERVICE_ROLE_KEY` | same page → **service_role** (click reveal) | your local machine only, root `.env`, for the seed script | **never** |
| `MOYASAR_PUBLISHABLE_KEY` | Moyasar → Settings → **API Keys** → Publishable (`pk_test_…`) | Vercel (web only), `apps/web/.env` | yes — by design |
| `MOYASAR_SECRET_KEY` | same page → Secret (`sk_test_…`) | Supabase Edge Function secrets only | **never** |
| `MOYASAR_WEBHOOK_SECRET` | **you invent it** — `openssl rand -hex 32` | Supabase Edge Function secrets **and** pasted into the Moyasar webhook form | **never** |

### 4.1 What each one actually is

- **anon key** — a JWT saying "I am an anonymous visitor". It grants nothing on
  its own; every row it can reach is decided by RLS. It is *meant* to ship in
  the bundle. This is why 3.2 step 3 matters: with RLS off, this key reads your
  whole database.
- **service_role key** — a JWT that **bypasses RLS entirely**. Treat it as the
  database password. It belongs on your machine and in Edge Function secrets,
  nowhere else. It must never appear in a Vercel project, because Vite inlines
  anything it is given.
- **Moyasar publishable key** — identifies your account to the hosted payment
  form. Public by design; it cannot fetch a payment or move money.
- **Moyasar secret key** — HTTP Basic username (empty password) against
  `api.moyasar.com`. It can read and refund payments. Server-side only.
- **webhook secret** — a shared string you choose. Moyasar sends it in the
  webhook **body** as `secret_token`; the function compares and rejects
  mismatches. It is **not** a URL. The webhook *URL* is
  `https://<ref>.supabase.co/functions/v1/moyasar-webhook`; the *secret* is the
  random string. They are two different fields on the same form.

### 4.2 Wiring them up

**Local development** — three files, all gitignored:

```bash
# apps/web/.env
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon>
VITE_SITE_NAME=techPlus
VITE_SUPPORT_EMAIL=support@example.com
MOYASAR_PUBLISHABLE_KEY=pk_test_...

# apps/admin/.env
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon>

# supabase/functions/.env   ← chmod 600
MOYASAR_SECRET_KEY=sk_test_...
MOYASAR_WEBHOOK_SECRET=<openssl rand -hex 32>
```

**Supabase Edge Functions** — push the secrets, then deploy:

```bash
npx supabase login
npx supabase link --project-ref <ref>
npx supabase secrets set --env-file supabase/functions/.env
npx supabase functions deploy verify-payment moyasar-webhook
```

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected into Edge Functions
automatically. Do not set them yourself.

**Vercel** — Settings → Environment Variables, ticked for Production, Preview
**and** Development. Exactly five on the storefront:

```
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
VITE_SITE_NAME
VITE_SUPPORT_EMAIL
MOYASAR_PUBLISHABLE_KEY
```

and two on admin (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). If a
service-role or secret key is already on a Vercel project, **rotate it** — it
has been in a build environment.

**Moyasar dashboard → Webhooks → Add webhook:**

| Field | Value |
| --- | --- |
| URL | `https://<ref>.supabase.co/functions/v1/moyasar-webhook` |
| HTTP Method | `POST` |
| Events | `payment_paid`, `payment_failed` |
| Secret Token | the `openssl rand -hex 32` string |

### 4.3 Rotating a leaked key

Assume any key that reached a log, a screenshot, a commit or a chat message is
compromised. Supabase: Project Settings → API → Rotate. Moyasar: Settings →
API Keys → regenerate. Then update the consumers listed in the table above.
Removing a key from a file does **not** un-leak it if it was ever committed —
check with `git log -p -S '<prefix>'`.

---

## 5. Security requirements (non-negotiable)

- Never hardcode a key. Never commit a real `.env`. `.env.example` files carry
  **empty** values.
- `MOYASAR_SECRET_KEY` and `SUPABASE_SERVICE_ROLE_KEY` must never reach a
  browser bundle, an API response, or a Vercel project.
- Never store raw PAN, CVV or expiry. The hosted Moyasar form holds the card;
  your database stores an id, an amount and a status.
- Never trust frontend payment status, a URL query parameter, a client-supplied
  amount or a client-supplied total. Re-fetch from the provider with the secret
  key server-side and compare against what the database already believes.
- Stay in **test mode**. Do not ask the user for live credentials.
- Ship three independent layers against secret leakage, and verify each:
  1. `.gitignore` covers every `.env`, including `supabase/functions/.env`;
  2. the Vite config **fails the build** if `MOYASAR_SECRET_KEY` appears in any
     frontend `.env*`;
  3. a verification step greps the built bundles for key prefixes.

---

## 6. Design system

Tokens in `packages/ui`, driven by `[data-theme]` on `<html>`; light and dark
both first-class.

- **Pink `#FA4B69`** — primary accent
- **Cyan `#00DCD9`** — secondary accent
- Backgrounds: **pure black** in dark, **white** in light
- Inter (UI) + JetBrains Mono (SKUs, codes, ids) via Google Fonts
- Restraint: no excessive gradients, no glassmorphism, no decorative motion

**PITFALL 5 — fluid type minimums.** `clamp()` minimums that are too large
overflow small screens. At 375px the hero headline must fit. Verify by measuring
`scrollWidth` vs `clientWidth`, not by eye.

**PITFALL 6 — grid track sizing.** A `display: grid` container with an implicit
`auto` column sizes to *max-content*, so a long headline can push a section
wider than the viewport while `overflow: hidden` silently clips it. Use
`grid-template-columns: minmax(0, 1fr)` on full-bleed sections.

**PITFALL 7 — CSS source order.** Put responsive overrides **after** the base
rule they override. A media query written earlier in the file loses to a later
base rule of equal specificity.

---

## 7. Storefront UX

Routes: `/` (about/experience), `/explore`, `/product/:slug`, `/search`,
`/cart`, `/checkout`, `/checkout/pay/:orderId`, `/payment/result`, `/orders`,
`/orders/:orderId`, `/account`, `/settings`, `/faq`, `/contact`, `/auth`.

### 7.1 Two routes, one continuous feeling

**Landing (`/`) and Explore (`/explore`) are separate routes.** The landing page
is a cinematic, GSAP-driven explanation of the store:

```
Choose → Best pricing → Buy → Delivery
```

Do **not** put the store grid below the intro on the same page and drive the
navigation state from scroll position. That produces a glitching sidebar when
scrolling back and forth, and makes "About" unable to return.

**Navigation shape is derived from the route, never from scroll offset:**

- `/` → floating pill navbar: `[LOGO] … Start shopping · FAQ · Contact · Account`
- every other route → sidebar (desktop) / bottom dock (mobile)

Keep navigation state and animation state in separate variables. The pill→rail
transformation animates with GSAP on geometry computed in JS (left/top/width/
height/border-radius), not by swapping CSS classes.

### 7.2 The scroll handoff

Reaching the end of the landing page transitions into `/explore` **by itself** —
no button. Once in Explore, scrolling up must **never** return to the landing
page; only the logo, the sidebar's About, or the Explore control go back.

Implement it as plain geometry on a `{ passive: true }` scroll listener:

```
on scroll:
  crossed        = sentinel.getBoundingClientRect().top <= innerHeight * (1 - threshold)
  atDocumentEnd  = innerHeight + scrollY >= scrollHeight - 2
  if not (crossed or atDocumentEnd): re-arm; return
  if not moving down: return
  if within the arming delay: return
  → fade the intro out, scrollTo(0), then navigate('/explore')
```

Three things this deliberately does not use:

- **Not ScrollTrigger.** Its "has entered" state survives re-creation, so the
  handoff cannot re-arm after the user navigates back.
- **Not `requestAnimationFrame` throttling.** rAF is paused on a hidden page,
  which makes the trigger silently dead in a background tab.
- **Not GSAP's `onComplete` to navigate.** Hanging routing off a tween means a
  dropped frame strands the user. Fire the tween, and navigate on an independent
  `setTimeout` of the same duration.

Also: an ordinary `document.body`-level `overflow: hidden` lock is not
acceptable — it breaks touch scrolling and the back button. Honour
`prefers-reduced-motion` by navigating immediately with no fade. Set
`history.scrollRestoration = 'manual'`.

The last landing section ends with a **non-interactive** cue, not a button:
the same pink `--accent` background as the primary button, a 2px cyan
`#00DCD9` border, the text "Scroll down to explore the store" and a bobbing
chevron. It is a `<p>` — not tabbable, `cursor: default`, `user-select: none`.
The hero at the top keeps its real "Start shopping" button.

**PITFALL 16 — `will-change` breaks GSAP pinning.** `will-change: transform`
(likewise `transform`, `filter`, `contain`) on a wrapper makes that element the
containing block for `position: fixed` descendants. ScrollTrigger pins **by
setting `position: fixed`**, so every pinned section in the subtree silently
mis-positions — sections appear not to animate at all. Diagnose by measuring a
fixed-position probe's `getBoundingClientRect().top`: it should be `0`. Never
put `will-change` on an ancestor of a pinned section.

**PITFALL 17 — scroll restoration lands the new route mid-page.** On route
change, call `ScrollTrigger.clearScrollMemory()` and reset to top
**unconditionally**, then again after `ScrollTrigger.refresh()` (~140ms). Do not
guard the reset behind a "has the user scrolled?" flag set by `wheel`/`touch`
listeners: the handoff *is* triggered by wheeling, the wheel motion continues
across the navigation, so the flag is always set and the correction never runs.
This bug does not reproduce under `window.scrollTo()`, which fires no wheel
events — it only appears with a real wheel.

### 7.3 The rest

Sidebar: Account, About, Search, Explore, Cart, Settings + collapse. Pressing
Explore while already there returns to `/`. When collapsed, render the logo
**mark only** — a clipped wordmark is a bug.

Popups (Account, Settings, cart-added) are GSAP-animated modals. Account shows
avatar, name, email, phone, edit/sign-out. Settings shows notifications + theme
with "View more settings". A floating assistant appears only outside the
landing page.

**PITFALL 8 — modal overflow.** Panels clip their overflow; a negative margin on
an avatar slices its top off.

**PITFALL 9 — entrance staggers.** A flat stagger across a product grid leaves
cards at different offsets for the whole animation, which reads as broken
alignment. Use a grid-aware stagger (`{ grid: 'auto', axis: 'y' }`) so a row
moves as one.

Every async surface needs loading / success / error / empty / retry states. No
blank rectangles. Clean up every GSAP context on unmount.

---

## 8. Payments — Moyasar, test mode

Official docs are the source of truth: <https://docs.moyasar.com>.
API base `https://api.moyasar.com/v1`. Auth is HTTP Basic with the secret key
as username and an **empty password**.

Flow:

```
Checkout → create_order()          order created, pending, nothing charged
         → /checkout/pay/:orderId  amount read from the order row
         → Moyasar hosted form     card data goes straight to Moyasar
         → /payment/result?id=…&order_id=…
         → verify-payment Edge Function   GET /v1/payments/{id} with SECRET key
         → confirm_card_payment()  re-checks status, amount, currency
         → order.payment_status = paid, codes released
```

- Amounts in **minor units** (halalas): 899.00 SAR → `89900`. Integer maths
  only; the database recomputes `round(total * 100)` and compares.
- Use Moyasar's hosted form (`https://cdn.moyasar.com/mpf/<version>/moyasar.{css,js}`)
  with `Moyasar.init({ element, amount, currency, description,
  publishable_api_key, callback_url, methods: ['creditcard'],
  supported_networks: ['mada','visa','mastercard','amex','unionpay'],
  metadata: { order_id } })`. Never build a card form yourself.
- `callback_url` receives `?id=<payment id>`. Landing there proves nothing —
  always verify server-side.
- `confirm_card_payment` is granted to **`service_role` only**. A signed-in
  customer must not be able to call it, or a browser could mark its own order
  paid.
- Also implement a `moyasar-webhook` Edge Function. It must ignore the amount
  and status in the body and **re-fetch the payment** before acting, and reject
  any request whose `secret_token` does not match the configured shared secret.
  Set `verify_jwt = false` for it in `supabase/config.toml` (Moyasar cannot
  present a Supabase JWT); `verify_jwt = true` for `verify-payment`.

Test cards: Moyasar's sandbox numbers from the docs. `4111111111111111` with
any future expiry and any CVV succeeds; the 3-D Secure emulator page then
offers explicit success/failure buttons. A failure there is the sandbox working
correctly, not a bug in the store.

**PITFALL 10 — provider statuses.** Moyasar has eight: `initiated, paid,
authorized, failed, refunded, captured, voided, verified`. Treating everything
that is not `paid` as a failure writes off an in-flight 3-D Secure payment.
Map: `paid|captured` → settled; `initiated|authorized|verified` → **pending**
(change nothing, let the caller retry); `failed|voided` → failed.

**PITFALL 11 — idempotency.** The redirect and the webhook race. Lock the order
row `FOR UPDATE`; if already paid with the same payment id return
`already_paid`; if already paid with a *different* id, raise. Add a unique index
on `payments.transaction_id` as the backstop.

**PITFALL 12 — the result page must reconcile.** If the verify call fails for
any reason, read the order back from the database before declaring failure — the
webhook may already have settled it. Reporting "payment failed" for a paid order
is the worst possible outcome.

**PITFALL 13 — Edge Function CORS.** The Supabase client attaches custom headers
(e.g. `x-application-name`). Any header missing from
`Access-Control-Allow-Headers` fails the preflight, so the real request is never
sent and the app sees only an opaque network error. **Reflect the incoming
`Access-Control-Request-Headers`** rather than hardcoding a list. This bug is
invisible to `curl` and reproduces 100% in a browser.

**PITFALL 18 — theming a third-party widget.** Moyasar's stylesheet uses
triple-repeated id selectors and `[payment-form=true]` attributes, which outrank
ordinary overrides — the card fields stay white in dark mode. Inject the vendor
CSS **first** (`head.insertBefore(link, head.firstChild)`) so your rules come
later, and prefix your selectors with `html` for the extra specificity. Verify
by computing the contrast ratio, not by looking.

---

## 9. Environment variables — exact names

See §4 for what each key *is*. This table is the naming contract.

| Variable | Where | Reaches browser |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `apps/web/.env`, `apps/admin/.env`, Vercel | yes |
| `VITE_SUPABASE_ANON_KEY` | both apps, Vercel | yes (safe — RLS governs it) |
| `VITE_SITE_NAME`, `VITE_SUPPORT_EMAIL` | web, Vercel | yes |
| `MOYASAR_PUBLISHABLE_KEY` | `apps/web/.env`, Vercel | yes — **no `VITE_` prefix** |
| `MOYASAR_SECRET_KEY` | `supabase/functions/.env` | **never** |
| `MOYASAR_WEBHOOK_SECRET` | `supabase/functions/.env` | **never** |
| `SUPABASE_SERVICE_ROLE_KEY` | local only, for the seed script | **never** |

Keep the `VITE_` prefix on the Supabase variables. If a build fails with
`VITE_SUPABASE_URL is not set`, the variable is missing or not ticked for that
environment — renaming it to drop the prefix makes it invisible to Vite and
breaks the app at runtime instead of at build time.

**PITFALL 14 — exposing an unprefixed variable.** Vite only exposes `VITE_*`.
To expose `MOYASAR_PUBLISHABLE_KEY`, do **not** widen `envPrefix` to
`MOYASAR_` — that would also inline `MOYASAR_SECRET_KEY` when both sit in one
file. Expose it by exact name through `define`, and read it with
`loadEnv(mode, dir, 'MOYASAR_PUBLISHABLE')`, a prefix that cannot match the
secret.

**PITFALL 15 — Turborepo env allowlist.** Turbo 2 passes tasks only the
variables declared in `turbo.json` → `tasks.build.env`. A variable set on the
hosting platform but missing there is **silently absent at build time** — the
build succeeds and ships without a payment key. Declare every build-time
variable.

Add build-time guards that fail the build when:
- `MOYASAR_SECRET_KEY` appears in a frontend `.env*` file, and
- required `VITE_*` variables are missing in a production build.

Warn (do not fail) when a backend secret is merely present in the build
environment — it is not bundled, but it does not belong there.

Write `.env.example` templates with **empty values** and gitignore every real
`.env`, including `supabase/functions/.env`.

---

## 10. Seed data

At least 5 realistic products per category (13 categories). Include name, SKU,
brand, price, short and full description, type, stock, category and a
placeholder image. Digital products get delivery metadata and demo codes that
are unmistakably fake: `DEMO-WIN11P-0001-TEST`. Keep digital `stock_quantity`
equal to the count of available codes.

Placeholder images: generate **local** labelled SVGs per category into each
app's `public/placeholders/`. Never depend on a remote image host.

Provide both `supabase/seed.sql` (idempotent, for the SQL editor) and a CLI
seeding script that uses the service-role key from the local machine only.

---

## 11. Deployment

### Supabase

1. Run `apply-all.sql` in the SQL editor (§3.1).
2. `npx supabase login && npx supabase link --project-ref <ref>`
3. Put `MOYASAR_SECRET_KEY` and `MOYASAR_WEBHOOK_SECRET` in
   `supabase/functions/.env`, then
   `npx supabase secrets set --env-file supabase/functions/.env`
4. `npx supabase functions deploy verify-payment moyasar-webhook`
5. **Authentication → URL Configuration → Redirect URLs**: add both deployed
   origins, or sign-in redirects fail.
6. Moyasar dashboard → Webhooks (§4.2).

### Vercel — two projects, same repository, frontend only

| Setting | Storefront | Admin |
| --- | --- | --- |
| Root Directory | `apps/web` | `apps/admin` |
| Include files outside root directory | **ON** | **ON** |
| Framework Preset | Vite (or Other) | same |
| Build / Install / Output | leave blank — `vercel.json` sets them | same |

`vercel.json` per app: build via
`cd ../.. && npx turbo run build --filter=@estore/<app>`, output `dist`,
SPA rewrite to `/index.html`, asset caching, security headers, and
`X-Robots-Tag: noindex` for admin.

Environment variables: only the `VITE_*` set plus `MOYASAR_PUBLISHABLE_KEY`,
ticked for Production, Preview **and** Development. Never put a service-role or
Moyasar secret key on a Vercel project. If Turbo warns that platform variables
are missing from `turbo.json`, **remove them from the platform** — do not
silence the warning by declaring them.

Commit and push before deploying: Vercel builds from the repository, not from
your working tree, so uncommitted config changes are invisible to it.

---

## 12. Honesty requirements

Never show a success state for something that did not happen.

- No payment gateway configured → card option is disabled and says why.
- Payment created but unverified → "awaiting payment", never "paid".
- No AI provider → the assistant answers from a local knowledge base and labels
  itself as such. Do not put an AI key in a browser bundle.
- No email provider → the contact form hands the message to the user's own mail
  client and says so; it never claims to have sent anything.
- No carrier integration → order status only, no invented tracking numbers.

---

## 13. Verification — required before reporting completion

1. `npm run check-types` and `npm run build` pass.
2. `select tablename, rowsecurity from pg_tables where schemaname='public'` —
   14 rows, all `true`.
3. A script that runs against Supabase **with the anon key only** and asserts:
   catalogue is readable and every category stocked; digital delivery metadata
   public; **codes, orders, order items, payments, profiles, addresses, carts
   and the audit trail return nothing**; inactive products hidden; functions
   installed and refusing anonymous callers.
4. Exercise the real flow with a signed-in user: cart → checkout → totals
   computed by the database → stock decremented → codes reserved → codes hidden
   before payment → admin marks paid → codes released to that buyer only →
   another customer and a signed-out visitor still see nothing.
5. Prove the negatives: over-ordering refused, address required for physical,
   client-sent totals ignored, non-admin refused by admin functions.
6. Grep the built bundles for `sk_test`, `sk_live`, `service_role` and the
   actual key strings. There must be no match.
7. Check responsive behaviour by **measuring** (`scrollWidth` vs `clientWidth`,
   computed colours, contrast ratios), not by eyeballing screenshots.
8. Scroll behaviour, in a real browser: landing hands off to Explore at the
   bottom; Explore opens at its top, not mid-page; scrolling up in Explore never
   returns to the landing page; logo/About/Explore do; the back button still
   works; the pinned landing sections animate (a fixed probe reads `top: 0`).

Report honestly: state what was verified, what was not, and why. Never claim a
sandbox payment succeeded unless a real transaction completed. An automated
browser pane that reports `visibilityState: hidden` cannot verify scroll or
GSAP behaviour — rAF is paused there. Say so and ask the user to confirm rather
than inferring a pass.
