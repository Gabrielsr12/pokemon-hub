-- POKE HUB: Liga Pokémon (Elite 4 + Campeão, Hall da Fama) e Batalha contra amigos
-- Rode no SQL Editor depois do 0012. Pode ser rodado de novo sem problema.
--
-- LIGA POKÉMON
--   * Abre só para quem tem as 8 insígnias (conferido aqui no banco).
--   * 5 lutas em sequência: Elite 1, 2, 3, 4 e o Campeão. Os Pokémon do jogador não são curados entre
--     as lutas (só com itens da Bag). Perder qualquer luta encerra a tentativa.
--   * A tentativa é aberta aqui (pokehub_league_start). Cada vitória é registrada (pokehub_league_win)
--     na ordem certa e cada luta precisa durar pelo menos 20 s. Sair no meio ou abrir outra tentativa
--     conta como derrota.
--   * Vencer o Campeão põe o time no Hall da Fama (pokehub_hall, leitura pública) e paga PokéMoedas:
--     1.000 no primeiro título, 300 nos seguintes (no máximo 1 título pago por dia).
--   * Ranking ganha o jogo 'league' (= número de títulos).
--
-- BATALHA CONTRA AMIGOS (assíncrona)
--   * Cada treinador registra um time de 5 Pokémon do PC (pokehub_team_set). O banco confere que os
--     5 são dele. Se um deles for solto do PC, ele sai do time e o time fica incompleto até ser montado de novo.
--   * Outro treinador escolhe o adversário e luta contra esse time, controlado pela CPU, todos no nível 50.
--   * O duelo é aberto aqui (pokehub_duel_start): o banco devolve os dois times (o navegador não escolhe os Pokémon).
--     Ele é fechado em pokehub_duel_end. Vitória com menos de 20 s não vale. Abrir outro duelo ou sair
--     no meio de um duelo com mais de 20 s conta como derrota.
--   * Vitória: 50 PokéMoedas, no máximo 5 vitórias pagas por dia e 1 por adversário por dia.
--   * Placar de ataque e de defesa em pokehub_teams; histórico em pokehub_duels (leitura pública).
--   * Ranking ganha o jogo 'duel' (= vitórias como desafiante).

-- ranking ganha 'league' e 'duel'
alter table public.pokehub_scores drop constraint if exists pokehub_scores_game_check;
alter table public.pokehub_scores add constraint pokehub_scores_game_check
  check (game in ('quiz', 'battle', 'dex', 'safari', 'gym', 'league', 'duel'));

-- uso interno: soma moedas
create or replace function public.pokehub_coins_add(p_profile uuid, p_gain int)
returns int
language plpgsql security definer set search_path = '' as $$
declare w public.pokehub_wallet;
begin
  w := public.pokehub_wallet_lock(p_profile);
  if p_gain > 0 then
    update public.pokehub_wallet x set coins = x.coins + p_gain, earned = x.earned + p_gain, updated_at = now()
    where x.profile_id = p_profile returning x.coins into w.coins;
  end if;
  return w.coins;
end $$;
revoke all on function public.pokehub_coins_add(uuid, int) from public, anon, authenticated;

-- uso interno: soma 1 num placar contado no banco
create or replace function public.pokehub_score_bump(p_profile uuid, p_game text, p_best int)
returns void
language sql security definer set search_path = '' as $$
  insert into public.pokehub_scores as sc (profile_id, game, best, plays, updated_at)
  values (p_profile, p_game, p_best, 1, now())
  on conflict (profile_id, game) do update set best = greatest(sc.best, excluded.best), plays = sc.plays + 1, updated_at = now();
$$;
revoke all on function public.pokehub_score_bump(uuid, text, int) from public, anon, authenticated;

-- ======================================================================================= LIGA
create table if not exists public.pokehub_league_run (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  team int[] not null,                                 -- as 5 cartas do jogador nesta tentativa
  stage int not null default 1 check (stage between 1 and 5),   -- próxima luta (1..4 Elite, 5 Campeão)
  started_at timestamptz not null default now(),
  stage_at timestamptz not null default now()          -- quando a luta atual começou
);
alter table public.pokehub_league_run enable row level security;
revoke all on public.pokehub_league_run from anon, authenticated;

create table if not exists public.pokehub_hall (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  team int[] not null,
  title int not null,                                  -- 1 = primeiro título deste treinador
  coins int not null default 0,
  won_at timestamptz not null default now()
);
create index if not exists pokehub_hall_time_idx on public.pokehub_hall (won_at desc);
create index if not exists pokehub_hall_profile_idx on public.pokehub_hall (profile_id, won_at desc);
alter table public.pokehub_hall enable row level security;
drop policy if exists "hall visivel" on public.pokehub_hall;
create policy "hall visivel" on public.pokehub_hall for select to anon, authenticated using (true);
revoke all on public.pokehub_hall from anon, authenticated;
grant select on public.pokehub_hall to anon, authenticated;

-- Hall da Fama com apelido e avatar (para o Ranking)
create or replace view public.pokehub_hall_board with (security_invoker = true) as
select h.id, h.profile_id, p.nickname, p.avatar, h.team, h.title, h.won_at
from public.pokehub_hall h join public.pokehub_profiles p on p.id = h.profile_id;
grant select on public.pokehub_hall_board to anon, authenticated;

-- uso interno: confere uma lista de espécies (n Pokémon de 1 a 1025, sem repetir)
create or replace function public.pokehub_valid_team(p_team int[], p_n int)
returns boolean language sql immutable set search_path = '' as $$
  select p_team is not null and cardinality(p_team) = p_n
     and (select count(distinct x) from unnest(p_team) x where x between 1 and 1025) = p_n;
$$;

-- começa uma tentativa na Liga (p_team = as 5 cartas que o jogador recebeu)
drop function if exists public.pokehub_league_start(uuid, text, int[]);
create function public.pokehub_league_start(p_profile uuid, p_secret text, p_team int[])
returns table (stage int, titles int, abandoned boolean)
language plpgsql security definer set search_path = '' as $$
declare v_badges int; v_old boolean; v_titles int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select count(*) into v_badges from public.pokehub_badges b where b.profile_id = p_profile;
  if v_badges < 8 then raise exception 'liga bloqueada' using errcode = 'P0001', hint = v_badges::text; end if;
  if not public.pokehub_valid_team(p_team, 5) then raise exception 'time invalido' using errcode = '22023'; end if;
  -- tentativa anterior que ficou aberta conta como derrota (soma uma partida no placar)
  delete from public.pokehub_league_run r where r.profile_id = p_profile returning true into v_old;
  if v_old then
    update public.pokehub_scores sc set plays = sc.plays + 1, updated_at = now() where sc.profile_id = p_profile and sc.game = 'league';
  end if;
  insert into public.pokehub_league_run (profile_id, team) values (p_profile, p_team);
  select count(*) into v_titles from public.pokehub_hall h where h.profile_id = p_profile;
  return query select 1, v_titles, coalesce(v_old, false);
end $$;

-- vitória numa luta da Liga. reason: null (valeu), 'sem_partida', 'rapido'
-- champion = true quando foi o Campeão (aí entra no Hall da Fama)
drop function if exists public.pokehub_league_win(uuid, text, int);
create function public.pokehub_league_win(p_profile uuid, p_secret text, p_stage int)
returns table (stage int, champion boolean, titles int, gained int, coins int, reason text)
language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_league_run; v_why text := null; v_champ boolean := false; v_titles int; v_gain int := 0; v_paid int; v_coins int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into r from public.pokehub_league_run x where x.profile_id = p_profile for update;
  if not found or r.stage is distinct from p_stage or now() - r.started_at > interval '3 hours' then v_why := 'sem_partida';
  elsif now() - r.stage_at < interval '20 seconds' then v_why := 'rapido';
  end if;

  if v_why = 'rapido' then
    delete from public.pokehub_league_run x where x.profile_id = p_profile;   -- vitória rápida demais anula a tentativa
  elsif v_why is null and p_stage < 5 then
    update public.pokehub_league_run x set stage = p_stage + 1, stage_at = now() where x.profile_id = p_profile;
    r.stage := p_stage + 1;
  elsif v_why is null then
    -- venceu o Campeão: Hall da Fama
    v_champ := true;
    delete from public.pokehub_league_run x where x.profile_id = p_profile;
    select count(*) into v_titles from public.pokehub_hall h where h.profile_id = p_profile;
    select count(*) into v_paid from public.pokehub_hall h
      where h.profile_id = p_profile and h.coins > 0 and (h.won_at at time zone 'America/Sao_Paulo')::date = public.pokehub_br_today();
    v_gain := case when v_titles = 0 then 1000 when v_paid = 0 then 300 else 0 end;
    insert into public.pokehub_hall (profile_id, team, title, coins) values (p_profile, r.team, v_titles + 1, v_gain);
    perform public.pokehub_coins_add(p_profile, v_gain);
    perform public.pokehub_score_bump(p_profile, 'league', v_titles + 1);
  end if;

  select count(*) into v_titles from public.pokehub_hall h where h.profile_id = p_profile;
  v_coins := public.pokehub_coins_add(p_profile, 0);
  return query select r.stage, v_champ, v_titles, v_gain, v_coins, v_why;
end $$;

-- derrota na Liga: encerra a tentativa
drop function if exists public.pokehub_league_lose(uuid, text);
create function public.pokehub_league_lose(p_profile uuid, p_secret text)
returns int
language plpgsql security definer set search_path = '' as $$
declare v_stage int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  delete from public.pokehub_league_run r where r.profile_id = p_profile returning r.stage into v_stage;
  if v_stage is not null then
    insert into public.pokehub_scores as sc (profile_id, game, best, plays, updated_at)
    values (p_profile, 'league', 0, 1, now())
    on conflict (profile_id, game) do update set plays = sc.plays + 1, updated_at = now();
  end if;
  return coalesce(v_stage, 0);
end $$;

-- ======================================================================= BATALHA CONTRA AMIGOS
create table if not exists public.pokehub_teams (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  catches bigint[] not null default '{}',     -- ids no PC (pokehub_catches)
  species int[] not null default '{}',        -- mesma ordem, para mostrar sem buscar o PC
  shiny boolean[] not null default '{}',
  atk_wins int not null default 0,  atk_losses int not null default 0,   -- como desafiante
  def_wins int not null default 0,  def_losses int not null default 0,   -- defendendo
  updated_at timestamptz not null default now()
);
alter table public.pokehub_teams enable row level security;
drop policy if exists "times visiveis" on public.pokehub_teams;
create policy "times visiveis" on public.pokehub_teams for select to anon, authenticated using (true);
revoke all on public.pokehub_teams from anon, authenticated;
grant select on public.pokehub_teams to anon, authenticated;

create table if not exists public.pokehub_duels (
  id bigint generated always as identity primary key,
  challenger uuid not null references public.pokehub_profiles(id) on delete cascade,
  defender uuid not null references public.pokehub_profiles(id) on delete cascade,
  challenger_team int[] not null,
  defender_team int[] not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  won boolean,                       -- do ponto de vista do desafiante; null = aberto ou anulado
  result text,                       -- 'vitoria', 'derrota', 'desistencia', 'anulado'
  coins int not null default 0
);
create index if not exists pokehub_duels_challenger_idx on public.pokehub_duels (challenger, started_at desc);
create index if not exists pokehub_duels_defender_idx on public.pokehub_duels (defender, ended_at desc);
alter table public.pokehub_duels enable row level security;
drop policy if exists "duelos visiveis" on public.pokehub_duels;
create policy "duelos visiveis" on public.pokehub_duels for select to anon, authenticated using (true);
revoke all on public.pokehub_duels from anon, authenticated;
grant select on public.pokehub_duels to anon, authenticated;

-- lista de adversários: times completos com apelido e avatar
create or replace view public.pokehub_team_board with (security_invoker = true) as
select t.profile_id, p.nickname, p.avatar, t.species, t.shiny, t.atk_wins, t.atk_losses, t.def_wins, t.def_losses, t.updated_at
from public.pokehub_teams t join public.pokehub_profiles p on p.id = t.profile_id
where cardinality(t.catches) = 5;
grant select on public.pokehub_team_board to anon, authenticated;

-- histórico com apelidos
create or replace view public.pokehub_duel_log with (security_invoker = true) as
select d.id, d.challenger, c.nickname as challenger_nick, c.avatar as challenger_avatar,
       d.defender, f.nickname as defender_nick, f.avatar as defender_avatar,
       d.challenger_team, d.defender_team, d.started_at, d.ended_at, d.won, d.result, d.coins
from public.pokehub_duels d
join public.pokehub_profiles c on c.id = d.challenger
join public.pokehub_profiles f on f.id = d.defender
where d.result in ('vitoria', 'derrota', 'desistencia');
grant select on public.pokehub_duel_log to anon, authenticated;

-- registra o time (5 Pokémon do PC do próprio treinador)
drop function if exists public.pokehub_team_set(uuid, text, bigint[]);
create function public.pokehub_team_set(p_profile uuid, p_secret text, p_catches bigint[])
returns table (species int[], shiny boolean[])
language plpgsql security definer set search_path = '' as $$
declare v_sp int[]; v_sh boolean[]; v_n int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_catches is null or cardinality(p_catches) <> 5 or (select count(distinct x) from unnest(p_catches) x) <> 5 then
    raise exception 'escolha 5 Pokemon diferentes' using errcode = '22023';
  end if;
  select count(*), array_agg(c.species order by u.ord), array_agg(c.shiny order by u.ord) into v_n, v_sp, v_sh
  from unnest(p_catches) with ordinality u(cid, ord)
  join public.pokehub_catches c on c.id = u.cid and c.profile_id = p_profile;
  if v_n <> 5 then raise exception 'pokemon nao encontrado' using errcode = 'P0002'; end if;
  insert into public.pokehub_teams as t (profile_id, catches, species, shiny, updated_at)
  values (p_profile, p_catches, v_sp, v_sh, now())
  on conflict (profile_id) do update set catches = excluded.catches, species = excluded.species, shiny = excluded.shiny, updated_at = now();
  return query select v_sp, v_sh;
end $$;

-- soltar um Pokémon do PC tira ele do time
create or replace function public.pokehub_team_on_release()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.pokehub_teams t set
    species = coalesce((select array_agg(c.species order by u.ord) from unnest(array_remove(t.catches, old.id)) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid), '{}'),
    shiny   = coalesce((select array_agg(c.shiny   order by u.ord) from unnest(array_remove(t.catches, old.id)) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid), '{}'),
    catches = array_remove(t.catches, old.id), updated_at = now()
  where t.profile_id = old.profile_id and old.id = any(t.catches);
  return null;
end $$;
revoke all on function public.pokehub_team_on_release() from public, anon, authenticated;
drop trigger if exists pokehub_team_on_release on public.pokehub_catches;
create trigger pokehub_team_on_release after delete on public.pokehub_catches
  for each row execute function public.pokehub_team_on_release();

-- uso interno: fecha o duelo aberto do desafiante (com mais de 20 s conta como desistência = derrota)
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
    return true;
  end if;
  update public.pokehub_duels x set ended_at = now(), result = 'anulado' where x.challenger = p_profile and x.ended_at is null;
  return false;
end $$;
revoke all on function public.pokehub_duel_abandon(uuid) from public, anon, authenticated;

-- abre um duelo contra o time registrado de outro treinador
drop function if exists public.pokehub_duel_start(uuid, text, uuid);
create function public.pokehub_duel_start(p_profile uuid, p_secret text, p_opponent uuid)
returns table (duel_id bigint, my_team int[], their_team int[], nickname text, avatar int, abandoned boolean)
language plpgsql security definer set search_path = '' as $$
declare me public.pokehub_teams; th public.pokehub_teams; v_id bigint; v_ab boolean; v_nick text; v_av int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_opponent is null or p_opponent = p_profile then raise exception 'escolha outro treinador' using errcode = '22023'; end if;
  select * into me from public.pokehub_teams t where t.profile_id = p_profile;
  if not found or cardinality(me.catches) <> 5 then raise exception 'registre seu time primeiro' using errcode = 'P0001'; end if;
  select * into th from public.pokehub_teams t where t.profile_id = p_opponent;
  if not found or cardinality(th.catches) <> 5 then raise exception 'adversario sem time' using errcode = 'P0001'; end if;
  v_ab := public.pokehub_duel_abandon(p_profile);
  insert into public.pokehub_duels (challenger, defender, challenger_team, defender_team)
  values (p_profile, p_opponent, me.species, th.species) returning id into v_id;
  select p.nickname, p.avatar into v_nick, v_av from public.pokehub_profiles p where p.id = p_opponent;
  return query select v_id, me.species, th.species, v_nick, v_av, v_ab;
end $$;

-- fecha o duelo. reason: null (valeu), 'sem_partida', 'rapido'
drop function if exists public.pokehub_duel_end(uuid, text, bigint, boolean);
create function public.pokehub_duel_end(p_profile uuid, p_secret text, p_duel bigint, p_won boolean)
returns table (won boolean, gained int, coins int, atk_wins int, atk_losses int, reason text)
language plpgsql security definer set search_path = '' as $$
declare d public.pokehub_duels; v_why text := null; v_gain int := 0; v_today int; v_same int; t public.pokehub_teams; v_coins int;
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
    select * into t from public.pokehub_teams x where x.profile_id = p_profile;
    if p_won then perform public.pokehub_score_bump(p_profile, 'duel', t.atk_wins);
    else
      insert into public.pokehub_scores as sc (profile_id, game, best, plays, updated_at) values (p_profile, 'duel', 0, 1, now())
      on conflict (profile_id, game) do update set plays = sc.plays + 1, updated_at = now();
    end if;
  end if;

  select * into t from public.pokehub_teams x where x.profile_id = p_profile;
  v_coins := public.pokehub_coins_add(p_profile, 0);
  return query select coalesce(p_won and v_why is null, false), v_gain, v_coins, t.atk_wins, t.atk_losses, v_why;
end $$;

-- permissões
revoke all on function public.pokehub_valid_team(int[], int) from public;
revoke all on function public.pokehub_league_start(uuid, text, int[]) from public;
revoke all on function public.pokehub_league_win(uuid, text, int) from public;
revoke all on function public.pokehub_league_lose(uuid, text) from public;
revoke all on function public.pokehub_team_set(uuid, text, bigint[]) from public;
revoke all on function public.pokehub_duel_start(uuid, text, uuid) from public;
revoke all on function public.pokehub_duel_end(uuid, text, bigint, boolean) from public;
grant execute on function public.pokehub_league_start(uuid, text, int[]) to anon, authenticated;
grant execute on function public.pokehub_league_win(uuid, text, int) to anon, authenticated;
grant execute on function public.pokehub_league_lose(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_team_set(uuid, text, bigint[]) to anon, authenticated;
grant execute on function public.pokehub_duel_start(uuid, text, uuid) to anon, authenticated;
grant execute on function public.pokehub_duel_end(uuid, text, bigint, boolean) to anon, authenticated;

notify pgrst, 'reload schema';
