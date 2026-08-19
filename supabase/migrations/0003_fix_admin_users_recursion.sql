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
