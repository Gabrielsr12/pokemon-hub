-- v88 (2026-12-22): duelo interrompido pode continuar, e o abandono conta no dia certo.
-- Rode depois da 0060. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0061_retomar_duelo_desfazer.sql.
--
-- Antes: um duelo aberto só era fechado quando o MESMO treinador começava outro, mesmo dias depois. Fechava com a data
-- daquele momento e, por isso, gastava o duelo valendo pontos daquele dia contra o mesmo adversário.
-- Agora:
--   * o duelo fica aberto por 3 horas (o prazo que pokehub_duel_end já usava) e pode ser retomado até 3 vezes;
--   * passou do prazo, conta como desistência, sem depender de quem saiu: pokehub_duel_sync() fecha os vencidos de todo mundo
--     quando qualquer treinador abre o menu, a temporada ou um duelo;
--   * o dia de um duelo é sempre o dia em que ele começou (ranking, PokéMoedas e "já duelou hoje");
--   * os duelos antigos e os pontos já dados não mudam.
alter table public.pokehub_duels add column if not exists resumes int not null default 0;
create index if not exists pokehub_duels_open_idx on public.pokehub_duels (started_at) where ended_at is null;

create or replace function public.pokehub_pvp_rate(p_duel bigint)
returns int
language plpgsql security definer set search_path = '' as $$
declare d public.pokehub_duels; rc int; rd int; e numeric; v_delta int;
begin
  select * into d from public.pokehub_duels x where x.id = p_duel for update;
  if not found or d.won is null or d.rated or d.result not in ('vitoria', 'derrota', 'desistencia') then return 0; end if;
  -- 1 duelo valendo pontos por dia contra o mesmo adversário (o dia em que o duelo começou)
  if exists (select 1 from public.pokehub_duels x
             where x.challenger = d.challenger and x.defender = d.defender and x.rated and x.id <> d.id
               and (x.started_at at time zone 'America/Sao_Paulo')::date = (d.started_at at time zone 'America/Sao_Paulo')::date) then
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

-- uso interno: fecha um duelo aberto como desistência. A data nunca passa do prazo nem do dia em que ele começou.
create or replace function public.pokehub_duel_forfeit(p_duel bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare d public.pokehub_duels;
begin
  select * into d from public.pokehub_duels x where x.id = p_duel and x.ended_at is null for update;
  if not found then return; end if;
  update public.pokehub_duels x set won = false, result = 'desistencia',
    ended_at = least(now(), d.started_at + interval '3 hours',
      ((d.started_at at time zone 'America/Sao_Paulo')::date + 1)::timestamp at time zone 'America/Sao_Paulo' - interval '1 second')
  where x.id = d.id;
  update public.pokehub_teams t set atk_losses = t.atk_losses + 1 where t.profile_id = d.challenger;
  update public.pokehub_teams t set def_wins = t.def_wins + 1 where t.profile_id = d.defender;
  perform public.pokehub_pvp_rate(d.id);
end $$;
revoke all on function public.pokehub_duel_forfeit(bigint) from public, anon, authenticated;

-- uso interno: fecha os duelos que passaram das 3 horas, de qualquer treinador
create or replace function public.pokehub_duel_sync()
returns void language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select x.id from public.pokehub_duels x where x.ended_at is null and x.started_at < now() - interval '3 hours'
           order by x.id for update skip locked loop
    perform public.pokehub_duel_forfeit(r.id);
  end loop;
end $$;
revoke all on function public.pokehub_duel_sync() from public, anon, authenticated;

-- começar outro duelo (ou desistir) fecha o que estava aberto. Menos de 20 s de luta = anulado.
create or replace function public.pokehub_duel_abandon(p_profile uuid)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare r record; v_ab boolean := false;
begin
  for r in select x.id, x.started_at from public.pokehub_duels x where x.challenger = p_profile and x.ended_at is null order by x.id for update loop
    if now() - r.started_at >= interval '20 seconds' then
      perform public.pokehub_duel_forfeit(r.id); v_ab := true;
    else
      update public.pokehub_duels x set ended_at = now(), result = 'anulado' where x.id = r.id;
    end if;
  end loop;
  return v_ab;
end $$;
revoke all on function public.pokehub_duel_abandon(uuid) from public, anon, authenticated;

-- o duelo em andamento deste treinador (null = nenhum)
create or replace function public.pokehub_duel_open(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_duel_sync();
  return (select jsonb_build_object('id', d.id, 'opp', d.defender, 'nickname', p.nickname, 'avatar', p.avatar, 'now', now(),
      'started_at', d.started_at, 'ends_at', d.started_at + interval '3 hours', 'left', greatest(0, 3 - d.resumes),
      'cup', (select y.match_id from public.pokehub_cup_plays y where y.duel_id = d.id limit 1))
    from public.pokehub_duels d join public.pokehub_profiles p on p.id = d.defender
    where d.challenger = p_profile and d.ended_at is null order by d.id desc limit 1);
end $$;
revoke all on function public.pokehub_duel_open(uuid, text) from public;
grant execute on function public.pokehub_duel_open(uuid, text) to anon, authenticated;

-- gasta uma das 3 retomadas. Devolve quantas sobraram, ou -1 se não dá mais.
create or replace function public.pokehub_duel_resume(p_profile uuid, p_secret text, p_duel bigint)
returns int language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  update public.pokehub_duels x set resumes = x.resumes + 1
  where x.id = p_duel and x.challenger = p_profile and x.ended_at is null and x.resumes < 3 and x.started_at > now() - interval '3 hours'
  returning 3 - x.resumes into v;
  return coalesce(v, -1);
end $$;
revoke all on function public.pokehub_duel_resume(uuid, text, bigint) from public;
grant execute on function public.pokehub_duel_resume(uuid, text, bigint) to anon, authenticated;

-- desistir do duelo aberto agora
create or replace function public.pokehub_duel_quit(p_profile uuid, p_secret text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_duel_abandon(p_profile);
end $$;
revoke all on function public.pokehub_duel_quit(uuid, text) from public;
grant execute on function public.pokehub_duel_quit(uuid, text) to anon, authenticated;

-- iguais às versões anteriores, com o dia do duelo = dia em que começou e com os vencidos fechados antes
create or replace function public.pokehub_duel_end(p_profile uuid, p_secret text, p_duel bigint, p_won boolean)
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
        and (x.started_at at time zone 'America/Sao_Paulo')::date = (d.started_at at time zone 'America/Sao_Paulo')::date;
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

create or replace function public.pokehub_duel_start(p_profile uuid, p_secret text, p_opponent uuid)
returns table (duel_id bigint, my_team int[], their_team int[], nickname text, avatar int, abandoned boolean)
language plpgsql security definer set search_path = '' as $$
declare me public.pokehub_teams; th public.pokehub_teams; v_def int[]; v_id bigint; v_ab boolean; v_nick text; v_av int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_opponent is null or p_opponent = p_profile then raise exception 'escolha outro treinador' using errcode = '22023'; end if;
  select * into me from public.pokehub_teams t where t.profile_id = p_profile;
  if not found or cardinality(me.catches) <> 5 then raise exception 'registre seu time primeiro' using errcode = 'P0001'; end if;
  select * into th from public.pokehub_teams t where t.profile_id = p_opponent;
  if not found or cardinality(th.catches) <> 5 then raise exception 'adversario sem time' using errcode = 'P0001'; end if;
  select x.species into v_def from public.pokehub_defense_teams x where x.profile_id = p_opponent;
  perform public.pokehub_duel_sync();
  v_ab := public.pokehub_duel_abandon(p_profile);
  insert into public.pokehub_duels (challenger, defender, challenger_team, defender_team)
  values (p_profile, p_opponent, me.species, v_def) returning id into v_id;
  select p.nickname, p.avatar into v_nick, v_av from public.pokehub_profiles p where p.id = p_opponent;
  return query select v_id, me.species, v_def, v_nick, v_av, v_ab;
end $$;

create or replace function public.pokehub_season_close()
returns void language plpgsql security definer set search_path = '' as $$
declare v date;
begin
  perform public.pokehub_duel_sync();
  for v in select g::date from generate_series(public.pokehub_season_first()::timestamp, public.pokehub_season_now()::timestamp - interval '1 month', interval '1 month') g
           where not exists (select 1 from public.pokehub_season_final f where f.season = g::date) loop
    -- 5 min de folga para um duelo que fechou bem na virada
    continue when now() < public.pokehub_season_at((v + interval '1 month')::date) + interval '5 minutes';
    -- duelo do mês ainda em andamento: espera ele terminar (no máximo 3 horas)
    continue when exists (select 1 from public.pokehub_duels d where d.ended_at is null and d.started_at < public.pokehub_season_at((v + interval '1 month')::date));
    perform pg_advisory_xact_lock(hashtext('pokehub_season_close'));
    insert into public.pokehub_season_final (season, profile_id, pos, points, wins, losses, defenses, species, shiny)
    select v, r.profile_id, r.pos, r.points, r.wins, r.losses, r.defenses, coalesce(t.species, '{}'), coalesce(t.shiny, '{}')
    from public.pokehub_season_rows(v) r left join public.pokehub_teams t on t.profile_id = r.profile_id
    where not exists (select 1 from public.pokehub_season_final f where f.season = v)
    on conflict do nothing;
  end loop;
end $$;

create or replace function public.pokehub_season_json(p_profile uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with s as (select public.pokehub_season_now() as cur),
  r as (select x.* from s, public.pokehub_season_rows(s.cur) x)
  select jsonb_build_object(
    'season', s.cur, 'now', now(), 'ends_at', public.pokehub_season_at((s.cur + interval '1 month')::date),
    'rules', '{"win":10,"strong":15,"loss":3,"defense":5,"podium_min":20}'::jsonb,
    'tiers', public.pokehub_season_tiers(), 'podium', public.pokehub_season_podium(),
    'claimed', (select coalesce(jsonb_agg(c.prize), '[]'::jsonb) from public.pokehub_season_claims c where c.season = s.cur and c.profile_id = p_profile),
    'pending', (select coalesce(jsonb_agg(to_jsonb(p)), '[]'::jsonb) from public.pokehub_season_pending(p_profile) p),
    'mine', (select jsonb_build_object('pos', r.pos, 'points', r.points, 'wins', r.wins, 'losses', r.losses, 'defenses', r.defenses) from r where r.profile_id = p_profile),
    'players', (select count(*) from r),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('profile_id', r.profile_id, 'nickname', p.nickname, 'avatar', p.avatar, 'title', p.title,
        'pos', r.pos, 'points', r.points, 'wins', r.wins, 'losses', r.losses, 'defenses', r.defenses,
        'species', coalesce(df.species, '{}'), 'shiny', coalesce(df.shiny, '{}')) order by r.pos), '[]'::jsonb)
      from r join public.pokehub_profiles p on p.id = r.profile_id left join public.pokehub_defense_teams df on df.profile_id = r.profile_id where r.pos <= 50),
    -- adversários com time completo; done = já valeu ponto contra ele hoje
    'rivals', (select coalesce(jsonb_agg(q.j order by q.done, q.rating desc), '[]'::jsonb) from (
        select x.done, x.rating, jsonb_build_object('profile_id', x.profile_id, 'nickname', x.nickname, 'avatar', x.avatar, 'rating', x.rating,
          'species', x.species, 'shiny', x.shiny, 'done', x.done, 'win', case when x.strong then 15 else 10 end) as j
        from (select t.profile_id, p.nickname, p.avatar, t.rating, df.species, df.shiny,
            t.rating > coalesce((select m.rating from public.pokehub_teams m where m.profile_id = p_profile), 1000)
              and round(32 * (1 - 1 / (1 + power(10::numeric, (t.rating - coalesce((select m.rating from public.pokehub_teams m where m.profile_id = p_profile), 1000)) / 400.0)))) > 16 as strong,
            exists (select 1 from public.pokehub_duels d where d.challenger = p_profile and d.defender = t.profile_id and d.rated
              and d.started_at >= public.pokehub_br_today()::timestamp at time zone 'America/Sao_Paulo') as done
          from public.pokehub_teams t join public.pokehub_defense_teams df on df.profile_id = t.profile_id join public.pokehub_profiles p on p.id = t.profile_id
          where cardinality(t.catches) = 5 and t.profile_id <> p_profile) x
        order by x.done, x.rating desc limit 30) q),
    'last', (select coalesce(jsonb_agg(jsonb_build_object('pos', f.pos, 'nickname', p.nickname, 'avatar', p.avatar, 'points', f.points,
        'species', f.species, 'shiny', f.shiny, 'me', f.profile_id = p_profile) order by f.pos), '[]'::jsonb)
      from public.pokehub_season_final f join public.pokehub_profiles p on p.id = f.profile_id
      where f.season = (s.cur - interval '1 month')::date and f.pos <= 3),
    'champions', (select coalesce(jsonb_agg(z.j order by z.season desc), '[]'::jsonb) from (
        select f.season, jsonb_build_object('season', f.season, 'profile_id', f.profile_id, 'nickname', p.nickname, 'avatar', p.avatar,
          'points', f.points, 'species', f.species, 'shiny', f.shiny) as j
        from public.pokehub_season_final f join public.pokehub_profiles p on p.id = f.profile_id
        where f.pos = 1 and f.points >= 20 order by f.season desc limit 12) z))
  from s;
$$;

notify pgrst, 'reload schema';
