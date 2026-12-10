-- finding.md S3: claim_reward trusted the app. A student holding their own JWT could call it through
-- PostgREST with any ref. Now every claim carries an HMAC made by the server with a secret that lives only
-- in the server env (CLAIM_SECRET) and in public.app_secrets, which no client role can read.
-- Set the row once per project:  insert into public.app_secrets (name, value) values ('claim', '<CLAIM_SECRET>');

create table if not exists public.app_secrets (name text primary key, value text not null);
alter table public.app_secrets enable row level security; -- no policies: nobody but definer functions reads it
revoke all on public.app_secrets from anon, authenticated;

drop function if exists public.claim_reward(text, text, integer, integer, text);

create or replace function public.claim_reward(p_source text, p_ref text, p_xp integer, p_coins integer, p_label text, p_sig text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_today integer; v_rows integer; v_secret text;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if p_source not in ('mission', 'achievement', 'boss') then raise exception 'Bad source'; end if;
  select value into v_secret from public.app_secrets where name = 'claim';
  if v_secret is null or p_sig is null or p_sig <> encode(extensions.hmac(
       auth.uid()::text || '|' || p_source || '|' || p_ref || '|' || p_xp || '|' || p_coins, v_secret, 'sha256'), 'hex') then
    raise exception 'Bad claim';
  end if;
  select count(*) into v_today from public.xp_events
   where user_id = auth.uid() and source in ('mission', 'achievement', 'boss') and created_at > now() - interval '1 day';
  if v_today >= 12 then raise exception 'Daily claim limit'; end if;
  insert into public.xp_events (user_id, source, ref, xp, coins, label)
  values (auth.uid(), p_source, left(p_ref, 120), least(greatest(p_xp, 0), 300), least(greatest(p_coins, 0), 60), left(p_label, 120))
  on conflict (user_id, source, ref) do nothing;
  get diagnostics v_rows = row_count;
  if p_source = 'achievement' and v_rows > 0 then
    insert into public.achievements (user_id, key) values (auth.uid(), left(p_ref, 80)) on conflict do nothing;
  end if;
  return v_rows > 0;
end $$;
revoke execute on function public.claim_reward(text, text, integer, integer, text, text) from public, anon;
grant execute on function public.claim_reward(text, text, integer, integer, text, text) to authenticated;
