# techPlus — E-Store

A full-stack technology storefront for **physical hardware** (CPUs, GPUs, memory, motherboards,
storage, power supplies, cases, cooling) and **digital goods** (Windows and software keys, game
keys, gift cards, store credit, discount cards).

Built as a Turborepo monorepo. **Vercel hosts the frontend only** — there is no application
server. The backend is Supabase: Row Level Security decides what every client may see, and the
decisions about money, stock and digital key ownership live in Postgres functions.

```
Landing experience  →  Explore  →  Product  →  Cart / Buy now  →  Checkout  →  Order + codes
```

---

## Table of contents

- [Project structure](#project-structure)
- [How it works](#how-it-works)
- [Installation](#installation)
- [Environment variables](#environment-variables)
- [Supabase setup](#supabase-setup)
- [Local development](#local-development)
- [Admin setup](#admin-setup)
- [Build commands](#build-commands)
- [Moyasar payment integration](#moyasar-payment-integration)
- [Deployment](#deployment)
- [Security model](#security-model)
- [Verification](#verification)

---

## Project structure

```
estore/
├── apps/
│   ├── web/            Customer storefront (React + Vite + GSAP)
│   ├── admin/          Administration dashboard (React + Vite)
│   └── server/         RETIRED — superseded by the database. Not built, safe to delete.
├── packages/
│   ├── types/          Database types (incl. RPC signatures), Zod schemas, constants
│   ├── utils/          Money maths, formatting, AppError, small helpers
│   ├── database/       Supabase client factories + the shared query layer (`/api`)
│   ├── ui/             Shared design system: tokens, components, hooks
│   └── config/         Shared tsconfig bases
├── supabase/
│   ├── migrations/     RLS policies + database functions  ← run these first
│   └── seed.sql        Demo catalogue
├── scripts/            Catalogue data, seeding, placeholder generation, verify
├── turbo.json
└── package.json        npm workspaces
```

**Why this split.** `packages/database/api` holds every query and RPC call, so the storefront and
the dashboard run the *same* data-access code instead of two drifting copies — which is most of
what the monorepo is buying you now that there is no server tier. `packages/types` is the single
source of truth for database shapes and validation. `packages/ui` gives both apps one design
system while their UX stays distinct.

---

## How it works

### The customer journey

`/` is a **cinematic landing experience** — a hero and a pinned, scroll-driven explanation of the
store's four steps (choose → price → buy → deliver). It is deliberately *not* a product grid.

`/explore` is the **store**. The visitor gets there by choosing to: **Start shopping** in the
navigation, the hero button, or the closing call to action. The two are separate routes, so the
experience never turns into the shop by accident, and **About** always brings the visitor back.

### The navigation

One element, two shapes. On the landing route it is a **floating pill**; everywhere else it is a
**rail** on desktop and a **bottom dock** on mobile. Moving between routes morphs it with GSAP —
geometry, radius, layout and content all animate.

The shape is derived purely from the route (`apps/web/src/store/UIProvider.tsx`). It used to be
driven by scroll position, which let the page and the navigation disagree about which mode they
were in; deriving it from the route makes that impossible.

### Where the backend lives

| Concern | Implementation |
| --- | --- |
| Authorization | Row Level Security — `supabase/migrations/0001_rls_policies.sql` |
| Checkout, totals, stock, key reservation | `create_order()` — `0002_functions.sql` |
| Order cancellation | `cancel_order()` |
| Admin transitions, key issuing, deletions | `admin_*()` functions |
| Audit trail | `log_catalog_change()` triggers + `record_admin_action()` |
| Catalogue / cart / account queries | `packages/database/api`, called straight from both apps |

Neither app holds a privileged credential. Both use the public anon key; the dashboard is not
trusted any more than the storefront is.

### Money and stock

The browser never decides a price. `create_order()` takes no price, subtotal or total as an
argument — it reads them from the products table, applies the delivery fee and writes the order
from its own numbers.

A Postgres function body is a single transaction, so checkout either completes entirely or leaves
nothing behind. Stock is taken with a `stock_quantity >= quantity` guard in the `UPDATE` itself, so
two simultaneous buyers cannot oversell the last unit.

| Order contents | Delivery fee |
| --- | --- |
| Any physical product | **10 SAR** flat |
| Mixed physical + digital | **10 SAR** flat |
| Digital only | **0 SAR** |

### Digital key delivery

Keys move through `available → reserved → sold`, and a customer only ever sees the code attached
to their own **paid** order.

1. **Checkout** claims a key per unit with `FOR UPDATE SKIP LOCKED`, so two simultaneous buyers can
   never be handed the same code. The key becomes `reserved` and is tied to the order.
2. **Payment confirmed** (admin, or a future gateway webhook) promotes reserved keys to `sold` and
   stamps `sold_at`. This is the moment the code becomes visible to the buyer.
3. **Cancellation** releases reserved keys back to `available` and restores stock.

`digital_product_keys` has **no policy for the anon role at all**, and the one policy that does
return a code requires all three of: the key is `sold`, it is attached to an order, and that order
belongs to `auth.uid()` and is paid. The storefront's key query carries no ownership filter of its
own — it does not need one, because the policy is the filter.

### What is deliberately *not* faked

| Feature | Behaviour when unconfigured |
| --- | --- |
| Card payment | No gateway ⇒ **nothing is charged**. The order is created with `payment_status = 'pending'` and the UI says so plainly. |
| Chatbot | Answers from the local knowledge base and labels itself "Store knowledge base". With no server there is nowhere to put an AI key that a visitor could not read, so it does not pretend to be an AI. |
| Contact form | Validates the message, gives it a reference and hands it to your own mail client addressed to the support inbox. It never claims to have sent anything itself. |
| Order tracking | No carrier integration ⇒ status only. No invented tracking numbers. |

---

## Installation

Requires **Node.js ≥ 20.19** and npm 10+.

```bash
git clone <your-repo-url> estore
cd estore
npm install
```

One install at the root wires up every workspace.

---

## Environment variables

Two `.env.example` files — one per frontend. There is nothing else to configure.

```bash
cp apps/web/.env.example   apps/web/.env
cp apps/admin/.env.example apps/admin/.env
```

| Variable | Both apps | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | yes | Project root, e.g. `https://ref.supabase.co` — **not** the `/rest/v1` endpoint |
| `VITE_SUPABASE_ANON_KEY` | yes | Public anon key. Safe to expose: Row Level Security governs it |
| `VITE_SITE_NAME` | yes | Display name |
| `VITE_SUPPORT_EMAIL` | storefront | Where the contact form addresses its message |
| `MOYASAR_PUBLISHABLE_KEY` | storefront | Moyasar `pk_test_…`. Note: no `VITE_` prefix — see below. Leave blank to disable card payments |

> **Never put a service-role key in a `VITE_*` variable.** It would be readable by anyone who
> opened devtools, and it bypasses every policy in this project. Both apps throw at startup if they
> detect one.

The service-role key is needed for exactly one thing — the optional CLI seeding script — and it
never leaves your machine. See below.

Moyasar's **secret** key is not in this table on purpose: it is a Supabase Edge Function secret, not
a frontend variable. See [Moyasar payment integration](#moyasar-payment-integration).

## Supabase setup

The schema (13 tables) is expected to exist already. If you are starting from an empty project,
create the tables described in `packages/types/src/database.types.ts`.

### 1. Install the backend (required)

This is the step that makes the apps work. Open the Supabase **SQL editor** and run, in order:

1. `supabase/migrations/0001_rls_policies.sql` — enables RLS and installs every policy
2. `supabase/migrations/0002_functions.sql` — installs `create_order`, `cancel_order`, the
   `admin_*` routines, the audit triggers and `catalog_facets`

`supabase/migrations/apply-all.sql` is both files concatenated if you prefer one paste. Everything
is idempotent, so re-running is safe.

Then confirm the result:

```bash
npm run verify
```

It checks the catalogue, proves a signed-out visitor cannot read codes, orders, profiles, carts or
the audit trail, and confirms the functions are installed and refuse anonymous callers.

### 2. Seed the catalogue

Two equivalent options — both are idempotent, so re-running is safe.

**Option A — SQL editor (no key on your machine)**

Paste `supabase/seed.sql` into the Supabase SQL editor and run it.

**Option B — from the CLI**

Seeding writes to tables that RLS closes to anonymous callers, so it needs the service-role key.
It is used only by this script and never ships to a browser.

```bash
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run seed
```

Either way you get **13 categories, 67 products** (5+ in every category) and **279 demo digital
codes**. Codes are obvious placeholders in the form `DEMO-WIN11P-0001-TEST` — they are inert and
cannot activate anything.

To change the catalogue, edit `scripts/catalog-data.mjs` and regenerate:

```bash
node scripts/generate-seed-sql.mjs      # rewrites supabase/seed.sql
node scripts/generate-placeholders.mjs  # rewrites the placeholder SVGs
```

### 3. Product images

Products ship with **local labelled placeholder SVGs** (`/placeholders/<category>.svg`), served by
the apps themselves so nothing depends on a remote host that could disappear. Each one states
`PRODUCT IMAGE` and the category, so an unfilled slot is always obvious rather than looking broken.

To replace them, upload real photography from the admin dashboard's product dialog, which writes a
`product_images` row pointing at the `product-images` storage bucket. `supabase/policies.sql`
contains the bucket and policy statements if the bucket does not exist yet.

### 4. Optional extras

`supabase/policies.sql` holds the storage-bucket policies for real product photography, and the
SQL for granting an administrator. Nothing in it is required to run the app.

---

## Local development

Run both frontends from the repository root:

```bash
npm run dev
```

| App | URL |
| --- | --- |
| Storefront | http://localhost:5173 |
| Admin | http://localhost:5174 |

Or individually:

```bash
npm run dev --workspace=@estore/web
npm run dev --workspace=@estore/admin
```

There is no local backend to start — both apps talk to your Supabase project directly, so what you
run locally exercises exactly the same policies and functions as production.

---

## Admin setup

Administrator access is decided **entirely by the `admin_users` table**. There is no hardcoded
admin email anywhere in the frontend, and hiding the admin routes is never the only protection —
every `/api/admin/*` request re-checks the table server-side.

1. Create the user in Supabase Auth (Authentication → Users → Add user).
2. Find their id:
   ```sql
   SELECT id, email FROM auth.users ORDER BY created_at DESC;
   ```
3. Grant the role:
   ```sql
   INSERT INTO public.admin_users (user_id, role)
   VALUES ('<user-uuid>', 'super_admin')
   ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role;
   ```

Roles: `admin` for everyday management, `super_admin` additionally for deleting products and
categories. Signing in at `/login` on the admin app with a non-admin account produces a clear
"not registered as an administrator" message rather than a blank page.

Every meaningful change is written to `admin_actions` and shown on the **Activity** screen.

---

## Build commands

```bash
npm run build          # build both frontends through Turborepo
npm run check-types    # strict TypeScript across all workspaces
npm run verify         # verify the Supabase backend (policies + functions)
npm run build:web      # single targets
npm run build:admin
npm run seed           # push the demo catalogue (needs a service-role key)
npm run seed:sql       # regenerate supabase/seed.sql from scripts/catalog-data.mjs
```

Outputs: `apps/web/dist` and `apps/admin/dist` — static assets, nothing else.

---

## Moyasar payment integration

Card payments run through [Moyasar](https://moyasar.com). The store ships configured for
**test mode**: with `pk_test_…` / `sk_test_…` keys no real money moves.

### Where the secret key lives

There is no application server in this project, and a Moyasar secret key can refund, capture and
list every payment on the account — so it cannot go anywhere near the browser. It lives in a
**Supabase Edge Function**, which is part of Supabase and therefore consistent with "the backend is
only Supabase, Vercel serves only the frontend".

| Key | Format | Lives in | Reaches the browser |
| --- | --- | --- | --- |
| Publishable | `pk_test_…` | `apps/web/.env` as `MOYASAR_PUBLISHABLE_KEY` | **Yes** — by design; it can only create payments |
| Secret | `sk_test_…` | Supabase Edge Function secret `MOYASAR_SECRET_KEY` | **Never** |

Both names are unprefixed, matching the convention in the spec. Vite normally only exposes
`VITE_`-prefixed variables, so `apps/web/vite.config.ts` exposes `MOYASAR_PUBLISHABLE_KEY` by exact
name via `define` — not by widening the prefix rule, which would have inlined the secret key too if
the pair ever ended up in the same file.

Two guards back that up:

- **The build fails** if `MOYASAR_SECRET_KEY` appears in `apps/web/.env` (or `.env.local`,
  `.env.production`, `.env.development`), with instructions to rotate it.
- **The app throws at startup** if the publishable variable contains an `sk_` key.

### 1. Get test keys

Sign in to the [Moyasar dashboard](https://dashboard.moyasar.com) → **Settings → API keys**, and
copy the **test** publishable and secret keys.

### 2. Install the database side

Run `supabase/migrations/0005_moyasar_payments.sql` in the SQL editor. It adds the unique index that
makes settlement idempotent, and `confirm_card_payment()` — the only function that can mark an order
paid, granted to `service_role` alone so no browser session can call it.

### 3. Deploy the Edge Functions

**a. Link the project**

```bash
npx supabase login
npx supabase link --project-ref gmxnpcdpuzgkdclxnrlq
```

**b. Create the secrets file**

```bash
cp supabase/functions/.env.example supabase/functions/.env
```

**c. Edit `supabase/functions/.env` in your editor** and fill in two values:

```env
MOYASAR_SECRET_KEY=sk_test_your_secret_key
MOYASAR_WEBHOOK_SECRET=a-long-random-string-you-invent
```

`MOYASAR_WEBHOOK_SECRET` is a **password you make up**, not a URL and not a Moyasar key. It is how
the webhook endpoint recognises a genuine request. Generate one with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

You will paste this same string into the Moyasar dashboard later, in the webhook's *Secret token*
field. The webhook *URL* is a different thing entirely and goes in the dashboard only.

**d. Upload and deploy**

```bash
npm run functions:secrets   # sends the file's contents to Supabase
npm run functions:deploy    # deploys verify-payment + moyasar-webhook
```

`supabase/functions/.env` is git-ignored. `supabase/config.toml` already sets `verify_jwt = false`
for the webhook — Moyasar cannot present a Supabase JWT, and the endpoint authenticates by shared
secret instead.

### 4. Add the publishable key to the storefront

```bash
echo 'MOYASAR_PUBLISHABLE_KEY=pk_test_your_key' >> apps/web/.env
npm run dev
```

Restart the dev server after adding it — Vite reads env files at startup.

Without it, checkout shows card as unavailable and explains why — it does not fail at the payment
step.

### 5. Run a sandbox transaction

1. Sign in, add something to the cart, go to **Checkout**
2. Choose **Card** → **Continue to payment**
3. On the payment page use Moyasar's test card:

   | Field | Value |
   | --- | --- |
   | Number | `4111 1111 1111 1111` |
   | Expiry | any future date |
   | CVC | any 3 digits |
   | Name | anything |

4. Moyasar redirects to `/payment/result`, which verifies server-side and shows the outcome

To exercise the failure path, use a card Moyasar's sandbox declines (see their
[testing guide](https://docs.moyasar.com/guides/testing/)) — the order stays unpaid and offers a
retry.

### How verification works

```
Checkout ──> create_order()          order created, status pending, nothing charged
             ↓
/checkout/pay/:orderId               amount read from the order row in the database
             ↓
Moyasar hosted form                  card data goes straight to Moyasar, never to us
             ↓
/payment/result?id=…&order_id=…      landing here proves nothing
             ↓
verify-payment Edge Function         GET /v1/payments/{id} with the SECRET key
             ↓
confirm_card_payment()               re-checks status = paid, amount, currency
             ↓                       against the order's own total
        order.payment_status = paid  digital codes released
```

The browser never sends an amount or a status. Both come from Moyasar, and both are re-checked
against the database before anything changes. If the amount or currency disagrees the order is
marked `failed` and an error is raised — it can never become `paid`.

**Idempotency.** `confirm_card_payment` locks the order row, and a second call with the same payment
id returns `already_paid` without touching stock, codes or totals. A unique index on
`payments.transaction_id` is the backstop. Refreshing the result page, returning to it later, or a
webhook and a redirect racing each other are all safe.

**Webhooks.** `moyasar-webhook` settles orders server-to-server, so a payment still completes if the
customer closes the tab before being redirected. Configure it in the Moyasar dashboard under
**Settings → Webhooks**:

- URL: `https://<project-ref>.supabase.co/functions/v1/moyasar-webhook`
- Events: `payment_paid`, `payment_failed`
- Secret token: the value you set as `MOYASAR_WEBHOOK_SECRET`

It ignores the amount and status in the webhook body and re-fetches the payment from Moyasar before
acting, then calls the same idempotent function as the redirect path.

### Going live later

Only the keys change — no code does:

1. `pk_test_…` → `pk_live_…` in `MOYASAR_PUBLISHABLE_KEY`
2. `sk_test_…` → `sk_live_…` via `npm run functions:secrets`
3. Point the Moyasar webhook at your production function URL
4. Complete Moyasar merchant activation

Test and live behaviour are never branched on in code; the key decides. The UI shows a "sandbox
mode" notice purely by reading the `pk_test_` prefix.

## Deployment

**Vercel hosts the frontend, and only the frontend.** There is no server to deploy, no container,
and no second hosting bill — Supabase is the backend.

### Storefront → Vercel

| Setting | Value |
| --- | --- |
| Root Directory | `apps/web` |
| Build Command | `cd ../.. && npx turbo run build --filter=@estore/web` |
| Output Directory | `dist` |
| Install Command | `npm install --prefix ../..` |

`apps/web/vercel.json` already contains this plus SPA rewrites, asset caching and security headers.
Enable **"Include files outside the root directory"** so Vercel can see the workspace.

Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SITE_NAME`,
`VITE_SUPPORT_EMAIL`.

### Admin → Vercel

A second Vercel project on the same repository, with **Root Directory `apps/admin`** and the
`@estore/admin` filter. Its `vercel.json` adds `X-Robots-Tag: noindex, nofollow`.

Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SITE_NAME`.

### Supabase

Run the two migrations (see [Supabase setup](#supabase-setup)) and add each deployed origin under
**Authentication → URL Configuration → Redirect URLs** so sign-in redirects resolve.

No CORS configuration is needed: Supabase already allows browser origins, and the anon key is
designed to be public.

### There is no Render step

Earlier revisions deployed an Express API to Render. That server has been retired — its
responsibilities live in Supabase now (see [How it works](#how-it-works)) — so **nothing in this
repository deploys to Render**, and `render.yaml` has been removed. `apps/server` is excluded from
the workspace and never built.

### Deploy order

1. Run the migrations in Supabase (`0001` → `0005`).
2. Deploy the Edge Functions and set their secrets (see
   [Moyasar payment integration](#moyasar-payment-integration)).
3. Deploy the storefront and the admin app to Vercel with the variables above.
4. Add both origins to Supabase's redirect URL list.
5. `npm run verify` against the project to confirm the policies hold.

> **Turborepo note.** Turbo 2 passes only the environment variables declared in `turbo.json`'s
> `tasks.build.env`. A variable set in Vercel but missing from that list is silently absent at build
> time. `MOYASAR_PUBLISHABLE_KEY` is declared there — add any future build-time variable to the same
> list or it will not reach the bundle.

## Security model

- **No service-role key in any browser bundle.** Both React apps throw at startup if one is found.
- **Authorization is in the database.** Every table has RLS enabled, and administrator rights come
  from the `admin_users` table via a `SECURITY DEFINER` helper. Hiding a route is a convenience,
  never a control — the dashboard holds no credential the storefront does not.
- **Privileged work happens in functions, not in the client.** `orders`, `order_items` and
  `payments` have no customer INSERT policy at all. The only way to create an order is
  `create_order()`, which the browser can invoke but cannot inspect or alter.
- **The client cannot set prices or quantities beyond stock.** `create_order()` accepts no monetary
  argument; stock is taken with a guard in the `UPDATE`, inside a single transaction.
- **Digital codes are never bulk-exposed.** The catalogue API returns no codes at all; the order
  API returns only the codes attached to the caller's own paid order.
- **Order history is immutable.** `order_items` snapshots product name, SKU and unit price, so
  later edits to a product cannot rewrite what someone was charged.
- **Errors are curated.** Database failures are translated in `packages/database/api/errors.ts`
  into a stable code and a safe message; raw Postgres text goes to the console, never the UI.
- **Passwords are never handled by this codebase.** Supabase Auth owns them end to end.

---

## Verification

```bash
npm run verify
```

Runs against Supabase with the public anon key — exactly the access an untrusted browser has — and
checks that the catalogue is seeded and every category is stocked, that digital delivery metadata
is public while **codes, orders, order items, payments, profiles, addresses, carts and the audit
trail are not**, that inactive products stay hidden, and that the database functions are installed
and refuse anonymous callers.

The admin dashboard's **Settings** screen runs the same anon-visibility probe at runtime, so a
policy regression surfaces in the UI rather than silently.

---

## Tech stack

React 19 · TypeScript (strict) · Vite 7 · React Router 7 · GSAP 3 (+ ScrollTrigger, ScrollTo) ·
Supabase (PostgreSQL, RLS, PL/pgSQL, Auth, Storage) · Zod 4 · Turborepo 2 · Lucide · date-fns

Deployed as static assets on Vercel. No application server.
