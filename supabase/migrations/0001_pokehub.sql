-- POKE HUB: perfis de treinador e ranking
-- Leitura pública; escrita só pelas funções abaixo (cada perfil tem um segredo guardado no navegador do jogador).

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.pokehub_profiles (
  id uuid primary key default gen_random_uuid(),
  nickname text not null check (char_length(btrim(nickname)) between 3 and 16 and nickname ~ '^[[:alnum:]_ .À-ÿ-]+$'),
  avatar int not null default 25 check (avatar between 1 and 1025),
  secret_hash text not null,
  created_at timestamptz not null default now()
);
create unique index if not exists pokehub_profiles_nick_idx on public.pokehub_profiles (lower(btrim(nickname)));

create table if not exists public.pokehub_scores (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  game text not null check (game in ('quiz', 'battle', 'dex')),
  best int not null default 0,
  plays int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (profile_id, game)
);
create index if not exists pokehub_scores_rank_idx on public.pokehub_scores (game, best desc, updated_at);

alter table public.pokehub_profiles enable row level security;
alter table public.pokehub_scores enable row level security;

drop policy if exists "perfis visiveis" on public.pokehub_profiles;
create policy "perfis visiveis" on public.pokehub_profiles for select to anon, authenticated using (true);
drop policy if exists "placar visivel" on public.pokehub_scores;
create policy "placar visivel" on public.pokehub_scores for select to anon, authenticated using (true);

-- o hash do segredo nunca sai pela API
revoke all on public.pokehub_profiles from anon, authenticated;
grant select (id, nickname, avatar, created_at) on public.pokehub_profiles to anon, authenticated;
revoke all on public.pokehub_scores from anon, authenticated;
grant select on public.pokehub_scores to anon, authenticated;

create or replace view public.pokehub_leaderboard with (security_invoker = true) as
select s.game, s.profile_id, p.nickname, p.avatar, s.best, s.plays, s.updated_at,
       rank() over (partition by s.game order by s.best desc) as position
from public.pokehub_scores s
join public.pokehub_profiles p on p.id = s.profile_id
where s.best > 0;
grant select on public.pokehub_leaderboard to anon, authenticated;

create or replace function public.pokehub_create_profile(p_nickname text, p_avatar int)
returns table (id uuid, secret text)
language plpgsql security definer set search_path = '' as $$
declare v_secret text := encode(extensions.gen_random_bytes(24), 'hex'); v_id uuid;
begin
  insert into public.pokehub_profiles (nickname, avatar, secret_hash)
  values (btrim(p_nickname), coalesce(p_avatar, 25), encode(extensions.digest(v_secret, 'sha256'), 'hex'))
  returning pokehub_profiles.id into v_id;
  return query select v_id, v_secret;
end $$;

create or replace function public.pokehub_check(p_profile uuid, p_secret text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pokehub_profiles
                 where id = p_profile and secret_hash = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex'));
$$;

create or replace function public.pokehub_update_profile(p_profile uuid, p_secret text, p_nickname text, p_avatar int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  update public.pokehub_profiles set nickname = btrim(p_nickname), avatar = p_avatar where id = p_profile;
end $$;

create or replace function public.pokehub_submit_score(p_profile uuid, p_secret text, p_game text, p_score int, p_finished boolean default true)
returns int language plpgsql security definer set search_path = '' as $$
declare v_max int; v_best int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  v_max := case p_game when 'quiz' then 2000 when 'battle' then 2500 when 'dex' then 1351 else -1 end;
  if v_max < 0 or p_score < 0 or p_score > v_max then raise exception 'pontuacao invalida' using errcode = '22023'; end if;
  insert into public.pokehub_scores as s (profile_id, game, best, plays, updated_at)
  values (p_profile, p_game, p_score, case when p_finished then 1 else 0 end, now())
  on conflict (profile_id, game) do update
    set best = greatest(s.best, excluded.best),
        plays = s.plays + excluded.plays,
        updated_at = case when excluded.best > s.best then now() else s.updated_at end
  returning best into v_best;
  return v_best;
end $$;

revoke all on function public.pokehub_create_profile(text, int) from public;
revoke all on function public.pokehub_check(uuid, text) from public, anon, authenticated;
revoke all on function public.pokehub_update_profile(uuid, text, text, int) from public;
revoke all on function public.pokehub_submit_score(uuid, text, text, int, boolean) from public;
grant execute on function public.pokehub_create_profile(text, int) to anon, authenticated;
grant execute on function public.pokehub_update_profile(uuid, text, text, int) to anon, authenticated;
grant execute on function public.pokehub_submit_score(uuid, text, text, int, boolean) to anon, authenticated;
