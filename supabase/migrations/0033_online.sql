-- v37 (2026-12-19): Treinadores online (pedido do Gabriel). Rode depois da 0032. Pode rodar de novo sem problema.
-- Para desfazer: supabase/desfazer/0033_online_desfazer.sql.
--
-- O site manda um "estou aqui" (pokehub_presence_ping) a cada minuto enquanto a aba está aberta e visível, dizendo onde o
-- treinador está (mapa, batalha, pesca...). pokehub_online lista quem mandou sinal nos últimos 3 minutos, com apelido,
-- avatar, título, lugar e se tem time de batalha registrado (para desafiar). pokehub_presence_bye tira o treinador da lista
-- quando ele fecha a aba.

create table if not exists public.pokehub_presence (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  place text not null default 'menu',
  last_seen timestamptz not null default now(),
  since timestamptz not null default now()
);
create index if not exists pokehub_presence_seen_idx on public.pokehub_presence (last_seen desc);
alter table public.pokehub_presence enable row level security;
revoke all on public.pokehub_presence from anon, authenticated;

create or replace function public.pokehub_presence_ping(p_profile uuid, p_secret text, p_place text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_place text := lower(left(coalesce(p_place, 'menu'), 16)); v_n int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if v_place !~ '^[a-z]+$' then v_place := 'menu'; end if;
  insert into public.pokehub_presence as x (profile_id, place, last_seen, since) values (p_profile, v_place, now(), now())
  on conflict (profile_id) do update set place = v_place, last_seen = now(),
    since = case when x.last_seen < now() - interval '3 minutes' then now() else x.since end;
  select count(*) into v_n from public.pokehub_presence x where x.last_seen > now() - interval '3 minutes';
  return jsonb_build_object('online', v_n, 'server_now', now());
end $$;

create or replace function public.pokehub_presence_bye(p_profile uuid, p_secret text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then return; end if;
  update public.pokehub_presence x set last_seen = now() - interval '10 minutes' where x.profile_id = p_profile;
end $$;

create or replace function public.pokehub_online(p_limit int default 60)
returns table (profile_id uuid, nickname text, avatar int, title text, place text, last_seen timestamptz, since timestamptz, has_team boolean, rating int)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nickname, p.avatar, p.title, x.place, x.last_seen, x.since,
    coalesce(cardinality(t.catches) = 5, false), t.rating
  from public.pokehub_presence x
  join public.pokehub_profiles p on p.id = x.profile_id
  left join public.pokehub_teams t on t.profile_id = x.profile_id
  where x.last_seen > now() - interval '3 minutes'
  order by x.since asc
  limit greatest(1, least(coalesce(p_limit, 60), 200));
$$;

revoke all on function public.pokehub_presence_ping(uuid, text, text) from public;
revoke all on function public.pokehub_presence_bye(uuid, text) from public;
revoke all on function public.pokehub_online(int) from public;
grant execute on function public.pokehub_presence_ping(uuid, text, text) to anon, authenticated;
grant execute on function public.pokehub_presence_bye(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_online(int) to anon, authenticated;

notify pgrst, 'reload schema';
