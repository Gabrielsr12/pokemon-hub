-- POKE HUB: correções na contagem do Ranking
-- Rode no SQL Editor depois do 0008. Pode ser rodado de novo sem problema.
--
-- 1) Captura: a pontuação passa a ser SEMPRE o número de espécies diferentes que estão no PC agora.
--    Antes ela só subia: soltar o último Pokémon de uma espécie não tirava o ponto do ranking.
-- 2) Pokédex: os Pokémon pesquisados passam a ficar guardados na conta (tabela pokehub_dex_seen),
--    e não mais no navegador. Antes, quem trocava de conta no mesmo navegador levava a contagem junto,
--    e quem entrava em outro navegador começava do zero.
-- 3) pokehub_submit_score não aceita mais "dex" nem "safari" vindos do navegador: os dois são contados aqui.

-- 1) Captura -----------------------------------------------------------------------------------
create or replace function public.pokehub_safari_rescore()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_p uuid := coalesce(new.profile_id, old.profile_id); v_cnt int;
begin
  -- perfil sendo apagado: nada a fazer (o placar dele vai junto)
  if not exists (select 1 from public.pokehub_profiles p where p.id = v_p) then return null; end if;
  select count(distinct c.species) into v_cnt from public.pokehub_catches c where c.profile_id = v_p;
  insert into public.pokehub_scores as sc (profile_id, game, best, plays, updated_at)
  values (v_p, 'safari', v_cnt, 0, now())
  on conflict (profile_id, game) do update
    set best = excluded.best,
        updated_at = case when excluded.best > sc.best then now() else sc.updated_at end;
  return null;
end $$;
revoke all on function public.pokehub_safari_rescore() from public, anon, authenticated;

drop trigger if exists pokehub_catches_rescore on public.pokehub_catches;
create trigger pokehub_catches_rescore after insert or delete on public.pokehub_catches
  for each row execute function public.pokehub_safari_rescore();

-- acerta quem já soltou Pokémon
update public.pokehub_scores s
   set best = (select count(distinct c.species) from public.pokehub_catches c where c.profile_id = s.profile_id)
 where s.game = 'safari';

-- 2) Pokédex -----------------------------------------------------------------------------------
create table if not exists public.pokehub_dex_seen (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  species int not null check (species between 1 and 1025),
  seen_at timestamptz not null default now(),
  primary key (profile_id, species)
);
alter table public.pokehub_dex_seen enable row level security;
revoke all on public.pokehub_dex_seen from anon, authenticated;

create or replace function public.pokehub_dex_seen(p_profile uuid, p_secret text, p_species int[])
returns int language plpgsql security definer set search_path = '' as $$
declare v_cnt int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if coalesce(cardinality(p_species), 0) > 1100 then raise exception 'lista grande demais' using errcode = '22023'; end if;
  insert into public.pokehub_dex_seen (profile_id, species)
  select distinct p_profile, x from unnest(coalesce(p_species, '{}')) x where x between 1 and 1025
  on conflict do nothing;
  select count(*) into v_cnt from public.pokehub_dex_seen d where d.profile_id = p_profile;
  insert into public.pokehub_scores as sc (profile_id, game, best, plays, updated_at)
  values (p_profile, 'dex', v_cnt, 0, now())
  on conflict (profile_id, game) do update
    set best = excluded.best,
        updated_at = case when excluded.best > sc.best then now() else sc.updated_at end;
  return v_cnt;
end $$;
revoke all on function public.pokehub_dex_seen(uuid, text, int[]) from public;
grant execute on function public.pokehub_dex_seen(uuid, text, int[]) to anon, authenticated;

-- 3) envio de recordes pelo navegador: só Batalha e Quem é? ------------------------------------
create or replace function public.pokehub_submit_score(p_profile uuid, p_secret text, p_game text, p_score int, p_finished boolean default true)
returns int language plpgsql security definer set search_path = '' as $$
declare v_max int; v_best int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_game in ('dex', 'safari') then   -- contados pelo banco; versões antigas do site ainda mandam
    select s.best into v_best from public.pokehub_scores s where s.profile_id = p_profile and s.game = p_game;
    return coalesce(v_best, 0);
  end if;
  v_max := case p_game when 'quiz' then 2000 when 'battle' then 2500 else -1 end;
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
revoke all on function public.pokehub_submit_score(uuid, text, text, int, boolean) from public;
grant execute on function public.pokehub_submit_score(uuid, text, text, int, boolean) to anon, authenticated;

notify pgrst, 'reload schema';
