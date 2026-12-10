-- Accounts created before the on_auth_user_created trigger (or where it failed) have no profile.
-- Creates the caller's own profile with defaults only; nothing else can be set through this.
create or replace function public.ensure_profile()
returns void language sql security definer set search_path = '' as $$
  insert into public.profiles (id) select auth.uid() where auth.uid() is not null
  on conflict (id) do nothing;
$$;
revoke all on function public.ensure_profile() from public, anon;
grant execute on function public.ensure_profile() to authenticated;
