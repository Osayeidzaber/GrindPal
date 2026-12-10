-- finding DB2: daily photo clean-up. The edge function `sweep-photos` does the deleting (only the Storage API
-- may delete files); pg_cron calls it at 03:00 UTC with a shared secret kept in public.app_secrets ('sweep').
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Files in the uploads bucket whose owner folder no longer matches a profile (account deleted).
create or replace function public.orphan_upload_paths()
returns table (name text) language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
   where o.bucket_id = 'uploads'
     and not exists (select 1 from public.profiles p where p.id::text = split_part(o.name, '/', 1))
   limit 500;
$$;
revoke execute on function public.orphan_upload_paths() from public, anon, authenticated;
grant execute on function public.orphan_upload_paths() to service_role;

select cron.unschedule('sweep-photos') where exists (select 1 from cron.job where jobname = 'sweep-photos');
select cron.schedule('sweep-photos', '0 3 * * *', $$
  select net.http_post(
    url := 'https://vdkmwqkakmigagytyphz.supabase.co/functions/v1/sweep-photos',
    headers := jsonb_build_object('content-type', 'application/json',
      'x-sweep-secret', (select value from public.app_secrets where name = 'sweep')),
    body := '{}'::jsonb)
$$);
