# techPlus — full build prompt

Give this file to a capable coding agent to reproduce the project end to end.
It encodes the target architecture *and* the specific traps that cost time the
first time round. Sections marked **PITFALL** are not theoretical — each one is
a bug that actually happened. Read them before writing the relevant code.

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
  migrations/   RLS policies, functions, triggers
  functions/    Edge Functions
scripts/        catalogue data, seeding, placeholders, verification
```

`packages/database/api` is the point of the monorepo: both apps run the *same*
query code rather than two drifting copies.

**Strict TypeScript everywhere.** `noUncheckedIndexedAccess`, `strict`,
`verbatimModuleSyntax`. Avoid `any`.

---

## 3. Database schema (already exists — do not redesign)

13 tables: `profiles`, `categories`, `products`, `product_images`,
`digital_products`, `digital_product_keys`, `addresses`, `cart_items`,
`orders`, `order_items`, `payments`, `user_settings`, `admin_users`,
`admin_actions`.

Key columns and enums:

- `products.product_type`: `physical | digital`
- `orders.status`: `pending | confirmed | processing | shipped | delivered | cancelled | completed`
- `orders.payment_status`: `pending | paid | failed | refunded`
- `orders.product_type`: `physical | digital | mixed`
- `payments.transaction_id` — reuse this for the payment-provider id; do not add a column
- `digital_product_keys.status`: `available | reserved | sold | disabled`
- `digital_products.delivery_type`: `key | code | credit | download`
- `admin_users.role`: `admin | super_admin`

Rules:
- Supabase Auth owns identity. Never build a password system.
- `order_items` stores **snapshots** (`product_name`, `product_sku`,
  `unit_price`) so history survives later product edits.
- Delivery fee: **flat 10 SAR** on any order containing a physical product;
  **0 SAR** for digital-only. Mixed orders pay 10.

---

## 4. What you must create in the database

Write idempotent SQL migrations under `supabase/migrations/`. The user runs
them in the Supabase SQL editor (you cannot execute DDL over PostgREST).

### 4.1 RLS policies — must be *authoritative*

**PITFALL 1.** Postgres combines policies with `OR`. A migration that only
*adds* policies cannot override a permissive one left over from the original
schema. Begin the migration by dropping **every** existing policy on the 14
tables, then create the full set. Anything less is not reproducible.

**PITFALL 2 — RLS recursion.** A policy on `admin_users` that calls a helper
which reads `admin_users` produces
`42P17: infinite recursion detected in policy for relation "admin_users"`,
which breaks the account page and the whole dashboard. The policy on
`admin_users` must be a plain `user_id = auth.uid()` comparison with no function
call and no subquery on itself.

**PITFALL 3 — helper collision.** The project may already define
`public.is_admin()`. Creating `is_admin(uid uuid DEFAULT auth.uid())` adds an
*overload*, and a bare `is_admin()` call then fails with
`42725: function is_admin() is not unique`. Define **zero-argument**
`is_admin()` / `is_super_admin()` with `CREATE OR REPLACE` (keeping the existing
signature), `SECURITY DEFINER`, and `SET search_path = public, pg_temp`.

Policy requirements:

- `categories`, `products`, `product_images`, `digital_products`: public read
  when active; administrator write.
- `digital_product_keys`: **no policy for `anon` at all.** One customer policy
  returning a row only when `status = 'sold'` **and** the key's order belongs to
  `auth.uid()` **and** that order is `paid`. Administrators read/write all.
- `profiles`, `addresses`, `cart_items`, `user_settings`: owner-scoped.
- `orders`, `order_items`, `payments`: owner may **read**. **No customer INSERT
  or UPDATE policy** — orders are created only by the checkout function.
- `admin_actions`: administrators read. No INSERT policy; written by triggers
  and definer functions.

End the migration with a `SELECT` from `pg_policies` so the operator can read
the final state.

### 4.2 Functions (`SECURITY DEFINER`, pinned `search_path`)

**PITFALL 4 — name collisions.** `CREATE OR REPLACE FUNCTION` only replaces an
identical signature; a differing one creates an ambiguous overload. Before
defining them, drop any pre-existing function of the same name regardless of
signature (iterate `pg_proc`, `DROP FUNCTION … regprocedure`), dropping
dependent triggers first.

- `create_order(payment_method, address_id, shipping jsonb, save_address, direct jsonb) → uuid`
  - Takes **no price, subtotal, delivery fee or total**. Reads them from
    `products`.
  - Resolves lines from the cart, or a single product for "Buy Now".
  - Rejects a line whose product no longer exists, with a clear message.
  - Validates active state, stock, and available key count per digital line.
  - Computes subtotal, applies the delivery rule, inserts order + items +
    payment row (`pending`).
  - Takes stock with a guard in the UPDATE (`stock_quantity >= quantity`) and
    checks the affected row count — this is what makes overselling impossible.
  - Reserves one key per digital unit with `FOR UPDATE SKIP LOCKED`.
  - Clears the cart when not a direct purchase.
- `cancel_order(order_id)` — customer-owned, only while pending/confirmed and
  unpaid; restores stock, releases reserved keys.
- `apply_paid_transition(order_id)` — shared "order just got paid" step:
  promotes `reserved` keys to `sold` with `sold_at`, advances order status.
  Both the admin path and the payment path must call this one function.
- `confirm_card_payment(order_id, payment_id, amount_minor, currency, provider_status) → jsonb`
  — see §8.
- `admin_update_order`, `admin_add_digital_keys`, `admin_set_key_status`,
  `admin_delete_product`, `admin_delete_category`, `sync_digital_stock`,
  `record_admin_action`, `catalog_facets`.
- Triggers on `products` and `categories` writing to `admin_actions`, so the
  audit trail cannot be skipped by a client.

Grants: `catalog_facets` to `anon, authenticated`; customer functions to
`authenticated`; **`confirm_card_payment` and `apply_paid_transition` to
`service_role` only** — revoke from `anon` and `authenticated`.

---

## 5. Security requirements (non-negotiable)

- No service-role key in any browser bundle. Both apps must throw at startup if
  they detect one.
- Digital codes are never sent to the storefront except the buyer's own, on a
  paid order.
- Totals and stock are decided by the database. The browser's opinion is never
  consulted.
- Admin rights come from `admin_users`, never a hardcoded email.
- Errors shown to users carry a stable code and a safe message. Raw Postgres
  text, stack traces and credentials go to the console/log only.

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
rule they override. A media query written earlier in the file loses to a
later base rule of equal specificity.

---

## 7. Storefront UX

Routes: `/` (about/experience), `/explore`, `/product/:slug`, `/search`,
`/cart`, `/checkout`, `/checkout/pay/:orderId`, `/payment/result`, `/orders`,
`/orders/:orderId`, `/account`, `/settings`, `/faq`, `/contact`, `/auth`.

**Landing (`/`) and Explore (`/explore`) are separate routes.** The landing page
is a cinematic, GSAP-driven explanation of the store:

```
Choose → Best pricing → Buy → Delivery
```

Do **not** put the store grid below the intro on the same page and drive the
navigation state from scroll position. That produces a glitching sidebar when
scrolling back and forth, and makes "About" unable to return. Navigation shape
is derived from the **route**:

- `/` → floating pill navbar: `[LOGO] … Start shopping · FAQ · Contact · Account`
- every other route → sidebar (desktop) / bottom dock (mobile)

"Start shopping" navigates to `/explore`. "About" in the sidebar returns to `/`.
Animate the pill→rail transformation with GSAP on geometry computed in JS
(left/top/width/height/border-radius), not by swapping CSS classes.

Sidebar: Account, About, Search, Explore, Cart, Settings + collapse. Pressing
Explore while already there collapses the rail. When collapsed, render the logo
**mark only** — a clipped wordmark is a bug.

Popups (Account, Settings, cart-added) are GSAP-animated modals. Account shows
avatar, name, email, phone, edit/sign-out. Settings shows notifications + theme
with "View more settings". A floating assistant appears only outside the landing
page.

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
- Also implement a `moyasar-webhook` Edge Function. It must ignore the amount
  and status in the body and **re-fetch the payment** before acting, and reject
  any request whose `secret_token` does not match a configured shared secret.
  Set `verify_jwt = false` for it in `supabase/config.toml` (Moyasar cannot
  present a Supabase JWT); `verify_jwt = true` for `verify-payment`.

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

---

## 9. Environment variables — exact names

| Variable | Where | Reaches browser |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `apps/web/.env`, `apps/admin/.env` | yes |
| `VITE_SUPABASE_ANON_KEY` | both apps | yes (safe — RLS governs it) |
| `VITE_SITE_NAME`, `VITE_SUPPORT_EMAIL` | web | yes |
| `MOYASAR_PUBLISHABLE_KEY` | `apps/web/.env` | yes — **no `VITE_` prefix** |
| `MOYASAR_SECRET_KEY` | `supabase/functions/.env` | **never** |
| `MOYASAR_WEBHOOK_SECRET` | `supabase/functions/.env` | **never** |
| `SUPABASE_SERVICE_ROLE_KEY` | local only, for the seed script | **never** |

**PITFALL 14 — exposing an unprefixed variable.** Vite only exposes `VITE_*`.
To expose `MOYASAR_PUBLISHABLE_KEY`, do **not** widen `envPrefix` to
`MOYASAR_` — that would also inline `MOYASAR_SECRET_KEY` when both sit in one
file. Expose it by exact name through `define`, and read it with
`loadEnv(mode, dir, 'MOYASAR_PUBLISHABLE')`, a prefix that cannot match the
secret.

**PITFALL 15 — Turborepo env allowlist.** Turbo 2 passes tasks only the
variables declared in `turbo.json` → `tasks.build.env`. A variable set on the
hosting platform but missing there is **silently absent at build time**. Declare
every build-time variable.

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

1. Run the migrations in order in the SQL editor.
2. `npx supabase login && npx supabase link --project-ref <ref>`
3. Put `MOYASAR_SECRET_KEY` and `MOYASAR_WEBHOOK_SECRET` in
   `supabase/functions/.env`, then
   `npx supabase secrets set --env-file supabase/functions/.env`
4. `npx supabase functions deploy verify-payment moyasar-webhook`
5. **Authentication → URL Configuration → Redirect URLs**: add both deployed
   origins, or sign-in redirects fail.
6. Moyasar dashboard → Webhooks: URL
   `https://<ref>.supabase.co/functions/v1/moyasar-webhook`, method **POST**,
   events `payment_paid` + `payment_failed`, Secret Token = the shared secret.
   (The webhook **URL** and the **secret** are different things.)

### Vercel — two projects, same repository, frontend only

| Setting | Storefront | Admin |
| --- | --- | --- |
| Root Directory | `apps/web` | `apps/admin` |
| Include files outside root directory | **ON** | **ON** |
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
2. A script that runs against Supabase **with the anon key only** and asserts:
   catalogue is readable and every category stocked; digital delivery metadata
   public; **codes, orders, order items, payments, profiles, addresses, carts
   and the audit trail return nothing**; inactive products hidden; functions
   installed and refusing anonymous callers.
3. Exercise the real flow with a signed-in user: cart → checkout → totals
   computed by the database → stock decremented → codes reserved → codes hidden
   before payment → admin marks paid → codes released to that buyer only →
   another customer and a signed-out visitor still see nothing.
4. Prove the negatives: over-ordering refused, address required for physical,
   client-sent totals ignored, non-admin refused by admin functions.
5. Grep the built bundles for any secret key. There must be none.
6. Check responsive behaviour by **measuring** (`scrollWidth` vs `clientWidth`,
   computed colours, contrast ratios), not by eyeballing screenshots.

Report honestly: state what was verified, what was not, and why. Never claim a
sandbox payment succeeded unless a real transaction completed.
