-- v87 (2026-12-22): time de defesa separado do time de ataque.
-- Rode depois da 0059. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0060_time_defesa_desfazer.sql.
--
--   * pokehub_teams.catches/species/shiny continuam sendo o time de ATAQUE: é com ele que o treinador desafia, sobe a Torre,
--     joga o capítulo 3 da história e cuida do Jardim.
--   * def_catches/def_species/def_shiny guardam o time de DEFESA, que a CPU controla quando outro treinador desafia.
--     Vazio (ou incompleto, se um deles saiu do PC) = o time de ataque também defende, como era até a v86.
--   * O mesmo Pokémon pode estar nos dois times. Para ser desafiado continua valendo a regra de ter o time de ataque completo.
--   * Quem vai desafiar vê o time de defesa: lista de adversários, Ranking, Temporada, Copa e Raio X.
alter table public.pokehub_teams add column if not exists def_catches bigint[] not null default '{}';
alter table public.pokehub_teams add column if not exists def_species int[] not null default '{}';
alter table public.pokehub_teams add column if not exists def_shiny boolean[] not null default '{}';

-- o time que defende de verdade
create or replace view public.pokehub_defense_teams with (security_invoker = true) as
select t.profile_id, cardinality(t.def_catches) = 5 as own,
  case when cardinality(t.def_catches) = 5 then t.def_catches else t.catches end as catches,
  case when cardinality(t.def_catches) = 5 then t.def_species else t.species end as species,
  case when cardinality(t.def_catches) = 5 then t.def_shiny else t.shiny end as shiny
from public.pokehub_teams t;
revoke all on public.pokehub_defense_teams from anon, authenticated;
grant select on public.pokehub_defense_teams to anon, authenticated;

-- registra o time de defesa. Lista vazia = volta a defender com o time de ataque.
create or replace function public.pokehub_team_defense_set(p_profile uuid, p_secret text, p_catches bigint[])
returns table (species int[], shiny boolean[])
language plpgsql security definer set search_path = '' as $$
declare v_sp int[] := '{}'; v_sh boolean[] := '{}'; v_n int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  p_catches := coalesce(p_catches, '{}');
  if cardinality(p_catches) > 0 then
    if cardinality(p_catches) <> 5 or (select count(distinct x) from unnest(p_catches) x) <> 5 then
      raise exception 'escolha 5 Pokemon diferentes' using errcode = '22023';
    end if;
    select count(*), array_agg(c.species order by u.ord), array_agg(c.shiny order by u.ord) into v_n, v_sp, v_sh
    from unnest(p_catches) with ordinality u(cid, ord)
    join public.pokehub_catches c on c.id = u.cid and c.profile_id = p_profile;
    if v_n <> 5 then raise exception 'pokemon nao encontrado' using errcode = 'P0002'; end if;
  end if;
  update public.pokehub_teams t set def_catches = p_catches, def_species = v_sp, def_shiny = v_sh, updated_at = now() where t.profile_id = p_profile;
  if not found then raise exception 'registre seu time primeiro' using errcode = 'P0001'; end if;
  return query select v_sp, v_sh;
end $$;
revoke all on function public.pokehub_team_defense_set(uuid, text, bigint[]) from public;
grant execute on function public.pokehub_team_defense_set(uuid, text, bigint[]) to anon, authenticated;

-- golpes e itens do time que defende (público, como pokehub_team_moves)
create or replace function public.pokehub_team_defense(p_profile uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'species', c.species, 'level', c.level, 'moves', c.moves, 'held', c.held) order by u.ord), '[]'::jsonb)
  from public.pokehub_defense_teams t, unnest(t.catches) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid
  where t.profile_id = p_profile;
$$;
revoke all on function public.pokehub_team_defense(uuid) from public;
grant execute on function public.pokehub_team_defense(uuid) to anon, authenticated;

-- soltar, evoluir ou trocar um Pokémon arruma os dois times
create or replace function public.pokehub_team_on_release()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.pokehub_teams t set
    species = coalesce((select array_agg(c.species order by u.ord) from unnest(array_remove(t.catches, old.id)) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid), '{}'),
    shiny   = coalesce((select array_agg(c.shiny   order by u.ord) from unnest(array_remove(t.catches, old.id)) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid), '{}'),
    catches = array_remove(t.catches, old.id), updated_at = now()
  where t.profile_id = old.profile_id and old.id = any(t.catches);
  update public.pokehub_teams t set
    def_species = coalesce((select array_agg(c.species order by u.ord) from unnest(array_remove(t.def_catches, old.id)) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid), '{}'),
    def_shiny   = coalesce((select array_agg(c.shiny   order by u.ord) from unnest(array_remove(t.def_catches, old.id)) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid), '{}'),
    def_catches = array_remove(t.def_catches, old.id), updated_at = now()
  where t.profile_id = old.profile_id and old.id = any(t.def_catches);
  return null;
end $$;

create or replace function public.pokehub_team_refresh(p_profile uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.pokehub_teams t set
    catches = coalesce((select array_agg(c.id order by u.ord) from unnest(t.catches) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid and c.profile_id = t.profile_id), '{}'),
    species = coalesce((select array_agg(c.species order by u.ord) from unnest(t.catches) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid and c.profile_id = t.profile_id), '{}'),
    shiny   = coalesce((select array_agg(c.shiny order by u.ord) from unnest(t.catches) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid and c.profile_id = t.profile_id), '{}'),
    def_catches = coalesce((select array_agg(c.id order by u.ord) from unnest(t.def_catches) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid and c.profile_id = t.profile_id), '{}'),
    def_species = coalesce((select array_agg(c.species order by u.ord) from unnest(t.def_catches) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid and c.profile_id = t.profile_id), '{}'),
    def_shiny   = coalesce((select array_agg(c.shiny order by u.ord) from unnest(t.def_catches) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid and c.profile_id = t.profile_id), '{}'),
    updated_at = now()
  where t.profile_id = p_profile;
end $$;

-- o duelo abre contra o time de defesa do adversário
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
  v_ab := public.pokehub_duel_abandon(p_profile);
  insert into public.pokehub_duels (challenger, defender, challenger_team, defender_team)
  values (p_profile, p_opponent, me.species, v_def) returning id into v_id;
  select p.nickname, p.avatar into v_nick, v_av from public.pokehub_profiles p where p.id = p_opponent;
  return query select v_id, me.species, v_def, v_nick, v_av, v_ab;
end $$;

-- o que os outros treinadores veem
create or replace view public.pokehub_team_board with (security_invoker = true) as
select t.profile_id, p.nickname, p.avatar, d.species, d.shiny, t.atk_wins, t.atk_losses, t.def_wins, t.def_losses, t.rating, t.updated_at, p.title
from public.pokehub_teams t join public.pokehub_defense_teams d on d.profile_id = t.profile_id join public.pokehub_profiles p on p.id = t.profile_id
where cardinality(t.catches) = 5;

create or replace view public.pokehub_pvp_board with (security_invoker = true) as
select t.profile_id, p.nickname, p.avatar, t.rating,
       t.atk_wins + t.def_wins as wins, t.atk_losses + t.def_losses as losses,
       d.species, d.shiny, cardinality(t.catches) = 5 as has_team,
       rank() over (order by t.rating desc) as position, p.title
from public.pokehub_teams t join public.pokehub_defense_teams d on d.profile_id = t.profile_id join public.pokehub_profiles p on p.id = t.profile_id
where t.atk_wins + t.atk_losses + t.def_wins + t.def_losses > 0;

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
              and d.ended_at >= public.pokehub_br_today()::timestamp at time zone 'America/Sao_Paulo') as done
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

create or replace function public.pokehub_cup_side(p_match bigint, p_id uuid, p_cpu int, p_seed int)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when p_cpu is not null then (select jsonb_build_object('cpu', p_cpu, 'seed', p_seed, 'nickname', c->>'name', 'avatar', (c->>'avatar')::int, 'species', c->'species', 'shiny', '[]'::jsonb)
      from jsonb_array_elements(public.pokehub_cup_cpus()) c where (c->>'n')::int = p_cpu)
    when p_id is null then jsonb_build_object('seed', p_seed, 'nickname', 'Saiu do jogo', 'species', '[]'::jsonb, 'shiny', '[]'::jsonb)
    else (select jsonb_build_object('id', p.id, 'seed', p_seed, 'nickname', p.nickname, 'avatar', p.avatar, 'species', coalesce(t.species, '{}'), 'shiny', coalesce(t.shiny, '{}'),
        'play', (select jsonb_build_object('ended', y.ended_at is not null, 'starts', y.starts, 'won', y.won, 'wo', y.wo, 'standing', y.standing, 'hp', y.hp, 'kos', y.kos, 'dmg', y.dmg, 'score', y.score)
                 from public.pokehub_cup_plays y where y.match_id = p_match and y.profile_id = p_id))
      from public.pokehub_profiles p left join public.pokehub_defense_teams t on t.profile_id = p.id where p.id = p_id) end;
$$;

create or replace function public.pokehub_cup_json(p_profile uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with s as (select public.pokehub_cup_week() as w, public.pokehub_cup_clock() as t)
  select jsonb_build_object('week', s.w, 'now', s.t, 'closes_at', public.pokehub_cup_at(s.w + 4), 'ends_at', public.pokehub_cup_at(s.w + 7),
    'open', s.t < public.pokehub_cup_at(s.w + 4),
    'done', exists (select 1 from public.pokehub_cups c where c.week = s.w and c.done_at is not null),
    'joined', exists (select 1 from public.pokehub_cup_entries e where e.week = s.w and e.profile_id = p_profile),
    'has_team', exists (select 1 from public.pokehub_teams t where t.profile_id = p_profile and cardinality(t.catches) = 5),
    'prizes', public.pokehub_cup_prizes(),
    'pending', (select coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) from public.pokehub_cup_pending(p_profile) q),
    'entries', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nickname', p.nickname, 'avatar', p.avatar, 'rating', t.rating,
        'species', coalesce(df.species, '{}'), 'shiny', coalesce(df.shiny, '{}')) order by t.rating desc nulls last, e.at), '[]'::jsonb)
      from public.pokehub_cup_entries e join public.pokehub_profiles p on p.id = e.profile_id left join public.pokehub_teams t on t.profile_id = e.profile_id left join public.pokehub_defense_teams df on df.profile_id = e.profile_id where e.week = s.w),
    'matches', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'grp', m.grp, 'round', m.round, 'slot', m.slot, 'winner', m.winner,
        'opens_at', public.pokehub_cup_at(m.week + 3 + m.round), 'closes_at', public.pokehub_cup_at(m.week + 4 + m.round),
        'a', public.pokehub_cup_side(m.id, m.a_id, m.a_cpu, m.a_seed), 'b', public.pokehub_cup_side(m.id, m.b_id, m.b_cpu, m.b_seed)) order by m.grp, m.round, m.slot), '[]'::jsonb)
      from public.pokehub_cup_matches m where m.week = s.w),
    'champions', (select coalesce(jsonb_agg(z.j order by z.week desc, z.grp), '[]'::jsonb) from (
        select m.week, m.grp, jsonb_build_object('week', m.week, 'champ', public.pokehub_cup_side(m.id, case when m.winner = 'a' then m.a_id else m.b_id end, case when m.winner = 'a' then m.a_cpu else m.b_cpu end, 0),
          'vice', public.pokehub_cup_side(m.id, case when m.winner = 'a' then m.b_id else m.a_id end, case when m.winner = 'a' then m.b_cpu else m.a_cpu end, 0)) as j
        from public.pokehub_cup_matches m where m.round = 3 and m.winner is not null order by m.week desc, m.grp limit 10) z),
    'titles', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'nickname', p.nickname, 'avatar', p.avatar, 'n', q.n) order by q.n desc, p.nickname), '[]'::jsonb) from (
        select case when m.winner = 'a' then m.a_id else m.b_id end as id, count(*) as n from public.pokehub_cup_matches m where m.round = 3 and m.winner is not null group by 1) q
      join public.pokehub_profiles p on p.id = q.id))
  from s;
$$;

notify pgrst, 'reload schema';
