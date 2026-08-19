# apps/server — retired

This Express API is **no longer part of the build or the deployment**. It is not
in the npm workspaces, Turborepo never builds it, and nothing in the storefront
or the dashboard imports from it.

## Why

The backend now lives entirely in Supabase:

| What it used to do | Where it lives now |
| --- | --- |
| Checkout, totals, stock, key reservation | `create_order()` — `supabase/migrations/0002_functions.sql` |
| Order cancellation | `cancel_order()` |
| Admin order transitions, key issuing, deletes | `admin_*()` functions |
| Authorization | Row Level Security — `supabase/migrations/0001_rls_policies.sql` |
| Catalogue / cart / account queries | `packages/database/src/api`, called directly by both apps |
| Audit trail | `log_catalog_change()` triggers + `record_admin_action()` |

Doing it in the database is stronger than the API was: a Postgres function body
is a single transaction, so checkout can no longer half-succeed and need a
compensating rollback, and key reservation uses `FOR UPDATE SKIP LOCKED`.

## Can I delete this directory?

Yes. Nothing references it. It is kept only so the previous implementation is
not lost, since this project is not under version control.
