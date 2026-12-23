-- Desfaz a migração 0063 (painel do administrador). O jogo volta a ficar sempre aberto para todos.
begin;
create or replace function public.pokehub_check(p_profile uuid, p_secret text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pokehub_profiles
                 where id = p_profile and secret_hash = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex'))
      or exists (select 1 from public.pokehub_sessions
                 where profile_id = p_profile and secret_hash = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex'));
$$;
revoke all on function public.pokehub_check(uuid, text) from public, anon, authenticated;
drop function if exists public.pokehub_admin_site(uuid, text, text, text, timestamptz);
drop function if exists public.pokehub_site_status(uuid, text);
drop function if exists public.pokehub_check_raw(uuid, text);
drop table if exists public.pokehub_site;
drop table if exists public.pokehub_admins;
notify pgrst, 'reload schema';
commit;
