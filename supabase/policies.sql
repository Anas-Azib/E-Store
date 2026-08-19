-- ===========================================================================
-- Optional extras
--
-- The required backend is in `supabase/migrations/`. Nothing in this file is
-- needed to run the store — these are the two things you do by hand.
-- ===========================================================================

-- 1. Grant an administrator (RUN ONCE, per admin) -----------------------------
--
-- Administrator authority is decided entirely by this table. There is no
-- hardcoded admin email anywhere in either frontend. Create the user in
-- Supabase Auth first, then insert their id here.
--
-- Find the id:
--   select id, email from auth.users order by created_at desc;

-- insert into public.admin_users (user_id, role)
-- values ('00000000-0000-0000-0000-000000000000', 'super_admin')
-- on conflict (user_id) do update set role = excluded.role;


-- 2. Product image storage (OPTIONAL) -----------------------------------------
--
-- Products ship with local placeholder SVGs. To upload real photography from
-- the admin dashboard you need the bucket and these policies: public read is
-- what makes images load on the storefront, writes stay with administrators.

-- insert into storage.buckets (id, name, public)
-- values ('product-images', 'product-images', true)
-- on conflict (id) do update set public = true;

-- create policy "product images are publicly readable"
--   on storage.objects for select to anon, authenticated
--   using (bucket_id = 'product-images');

-- create policy "administrators manage product images"
--   on storage.objects for all to authenticated
--   using (
--     bucket_id = 'product-images' and public.is_admin()
--   )
--   with check (
--     bucket_id = 'product-images' and public.is_admin()
--   );


-- 3. Confirm digital codes are not public (RECOMMENDED CHECK) -----------------
--
-- Must return zero rows, or a permission error:
--
--   set role anon;
--   select count(*) from public.digital_product_keys;
--   reset role;
--
-- `npm run verify` performs the same check over HTTP, and the admin dashboard's
-- Settings screen runs it at runtime.
