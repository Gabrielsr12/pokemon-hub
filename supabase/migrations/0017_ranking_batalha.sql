-- POKE HUB 0017: ranking único = Batalha de cartas contra jogadores (duelos)
--
-- O Ranking deixa de ter uma aba por jogo. Só conta a batalha de cartas contra o time de outro treinador:
--   * cada treinador com time tem PONTOS DE BATALHA (rating no estilo Elo), começando em 1000;
--   * vencer quem tem mais pontos rende mais; perder para quem tem menos custa mais (K = 32, mínimo 1 ponto);
--   * o defensor também ganha ou perde os mesmos pontos (a defesa é automática, com o time registrado);
--   * desistir (abrir outro duelo ou sair com mais de 20 s) conta como derrota;
--   * só o 1º duelo do dia contra o mesmo adversário mexe nos pontos (os outros contam só como vitória/derrota),
--     para ninguém subir no ranking batendo sempre no mesmo time fraco;
--   * os pontos de quem já duelou são recalculados aqui, em ordem, com o histórico de pokehub_duels.
-- Recordes pessoais (Quem é?, Batalha contra a CPU, Safari fujão...) continuam em pokehub_scores para o perfil,
-- mas a view pública de ranking por jogo (pokehub_leaderboard) sai.
-- Rode depois da 0016. Pode rodar mais de uma vez.

alter table public.pokehub_teams add column if not exists rating int not null default 1000;
alter table public.pokehub_duels add column if not exists rated boolean not null default false;
alter table public.pokehub_duels add column if not exists rating_delta int not null default 0;   -- do ponto de vista do desafiante
create index if not exists pokehub_teams_rating_idx on public.pokehub_teams (rating desc);

-- uso interno: aplica os pontos de um duelo terminado (vitória, derrota ou desistência). Devolve o delta do desafiante.
create or replace function public.pokehub_pvp_rate(p_duel bigint)
returns int
language plpgsql security definer set search_path = '' as $$
declare d public.pokehub_duels; rc int; rd int; e numeric; v_delta int;
begin
  select * into d from public.pokehub_duels x where x.id = p_duel for update;
  if not found or d.won is null or d.rated or d.result not in ('vitoria', 'derrota', 'desistencia') then return 0; end if;
  -- 1 duelo valendo pontos por dia contra o mesmo adversário
  if exists (select 1 from public.pokehub_duels x
             where x.challenger = d.challenger and x.defender = d.defender and x.rated and x.id <> d.id
               and (x.ended_at at time zone 'America/Sao_Paulo')::date = (d.ended_at at time zone 'America/Sao_Paulo')::date) then
    return 0;
  end if;
  -- trava os dois times sempre na mesma ordem (evita deadlock)
  perform 1 from public.pokehub_teams t where t.profile_id in (d.challenger, d.defender) order by t.profile_id for update;
  select t.rating into rc from public.pokehub_teams t where t.profile_id = d.challenger;
  select t.rating into rd from public.pokehub_teams t where t.profile_id = d.defender;
  if rc is null or rd is null then return 0; end if;
  e := 1 / (1 + power(10::numeric, (rd - rc) / 400.0));
  v_delta := round(32 * ((case when d.won then 1 else 0 end) - e));
  if d.won then v_delta := greatest(v_delta, 1); else v_delta := least(v_delta, -1); end if;
  v_delta := greatest(v_delta, 100 - rc);            -- ninguém fica abaixo de 100
  v_delta := least(v_delta, rd - 100);
  update public.pokehub_teams t set rating = t.rating + v_delta where t.profile_id = d.challenger;
  update public.pokehub_teams t set rating = t.rating - v_delta where t.profile_id = d.defender;
  update public.pokehub_duels x set rated = true, rating_delta = v_delta where x.id = d.id;
  return v_delta;
end $$;
revoke all on function public.pokehub_pvp_rate(bigint) from public, anon, authenticated;

-- recalcula os pontos de todo mundo com o histórico, em ordem
do $$
declare r record;
begin
  update public.pokehub_teams set rating = 1000;
  update public.pokehub_duels set rated = false, rating_delta = 0;
  for r in select x.id from public.pokehub_duels x
           where x.result in ('vitoria', 'derrota', 'desistencia') and x.won is not null and x.ended_at is not null
           order by x.ended_at, x.id loop
    perform public.pokehub_pvp_rate(r.id);
  end loop;
end $$;

-- desistência também vale pontos
create or replace function public.pokehub_duel_abandon(p_profile uuid)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare d public.pokehub_duels;
begin
  select * into d from public.pokehub_duels x where x.challenger = p_profile and x.ended_at is null order by x.id desc limit 1 for update;
  if not found then return false; end if;
  if now() - d.started_at >= interval '20 seconds' then
    update public.pokehub_duels x set ended_at = now(), won = false, result = 'desistencia' where x.challenger = p_profile and x.ended_at is null;
    update public.pokehub_teams t set atk_losses = t.atk_losses + 1 where t.profile_id = p_profile;
    update public.pokehub_teams t set def_wins = t.def_wins + 1 where t.profile_id = d.defender;
    perform public.pokehub_pvp_rate(d.id);
    return true;
  end if;
  update public.pokehub_duels x set ended_at = now(), result = 'anulado' where x.challenger = p_profile and x.ended_at is null;
  return false;
end $$;
revoke all on function public.pokehub_duel_abandon(uuid) from public, anon, authenticated;

-- fecha o duelo e devolve também os pontos de batalha. reason: null (valeu), 'sem_partida', 'rapido'
drop function if exists public.pokehub_duel_end(uuid, text, bigint, boolean);
create function public.pokehub_duel_end(p_profile uuid, p_secret text, p_duel bigint, p_won boolean)
returns table (won boolean, gained int, coins int, atk_wins int, atk_losses int, reason text, rating int, delta int, rated boolean)
language plpgsql security definer set search_path = '' as $$
declare d public.pokehub_duels; v_why text := null; v_gain int := 0; v_today int; v_same int; t public.pokehub_teams; v_coins int; v_delta int := 0; v_rated boolean := false;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into d from public.pokehub_duels x where x.id = p_duel and x.challenger = p_profile for update;
  if not found or d.ended_at is not null or now() - d.started_at > interval '3 hours' then v_why := 'sem_partida';
  elsif p_won and now() - d.started_at < interval '20 seconds' then v_why := 'rapido';
  end if;

  if v_why = 'rapido' then
    update public.pokehub_duels x set ended_at = now(), result = 'anulado' where x.id = p_duel;
  elsif v_why is null then
    if p_won then
      select count(*) filter (where x.coins > 0), count(*) filter (where x.coins > 0 and x.defender = d.defender) into v_today, v_same
      from public.pokehub_duels x where x.challenger = p_profile and x.result = 'vitoria'
        and (x.ended_at at time zone 'America/Sao_Paulo')::date = public.pokehub_br_today();
      if v_today < 5 and v_same = 0 then v_gain := 50; end if;
      update public.pokehub_teams x set atk_wins = x.atk_wins + 1 where x.profile_id = p_profile;
      update public.pokehub_teams x set def_losses = x.def_losses + 1 where x.profile_id = d.defender;
    else
      update public.pokehub_teams x set atk_losses = x.atk_losses + 1 where x.profile_id = p_profile;
      update public.pokehub_teams x set def_wins = x.def_wins + 1 where x.profile_id = d.defender;
    end if;
    update public.pokehub_duels x set ended_at = now(), won = p_won, result = case when p_won then 'vitoria' else 'derrota' end, coins = v_gain
    where x.id = p_duel;
    perform public.pokehub_coins_add(p_profile, v_gain);
    v_delta := public.pokehub_pvp_rate(p_duel);
    select x.rated into v_rated from public.pokehub_duels x where x.id = p_duel;
  end if;

  select * into t from public.pokehub_teams x where x.profile_id = p_profile;
  v_coins := public.pokehub_coins_add(p_profile, 0);
  return query select coalesce(p_won and v_why is null, false), v_gain, v_coins, t.atk_wins, t.atk_losses, v_why, t.rating, v_delta, v_rated;
end $$;
revoke all on function public.pokehub_duel_end(uuid, text, bigint, boolean) from public;
grant execute on function public.pokehub_duel_end(uuid, text, bigint, boolean) to anon, authenticated;

-- o ranking: só quem já duelou (atacando ou defendendo)
create or replace view public.pokehub_pvp_board with (security_invoker = true) as
select t.profile_id, p.nickname, p.avatar, t.rating,
       t.atk_wins + t.def_wins as wins, t.atk_losses + t.def_losses as losses,
       t.species, t.shiny, cardinality(t.catches) = 5 as has_team,
       rank() over (order by t.rating desc) as position
from public.pokehub_teams t join public.pokehub_profiles p on p.id = t.profile_id
where t.atk_wins + t.atk_losses + t.def_wins + t.def_losses > 0;
grant select on public.pokehub_pvp_board to anon, authenticated;

-- a lista de adversários mostra os pontos de cada um
drop view if exists public.pokehub_team_board;
create view public.pokehub_team_board with (security_invoker = true) as
select t.profile_id, p.nickname, p.avatar, t.species, t.shiny, t.atk_wins, t.atk_losses, t.def_wins, t.def_losses, t.rating, t.updated_at
from public.pokehub_teams t join public.pokehub_profiles p on p.id = t.profile_id
where cardinality(t.catches) = 5;
grant select on public.pokehub_team_board to anon, authenticated;

-- histórico com os pontos de cada duelo
drop view if exists public.pokehub_duel_log;
create view public.pokehub_duel_log with (security_invoker = true) as
select d.id, d.challenger, c.nickname as challenger_nick, c.avatar as challenger_avatar,
       d.defender, f.nickname as defender_nick, f.avatar as defender_avatar,
       d.challenger_team, d.defender_team, d.started_at, d.ended_at, d.won, d.result, d.coins, d.rated, d.rating_delta
from public.pokehub_duels d
join public.pokehub_profiles c on c.id = d.challenger
join public.pokehub_profiles f on f.id = d.defender
where d.result in ('vitoria', 'derrota', 'desistencia');
grant select on public.pokehub_duel_log to anon, authenticated;

-- sem ranking por jogo
drop view if exists public.pokehub_leaderboard;

notify pgrst, 'reload schema';
