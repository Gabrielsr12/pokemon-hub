-- v99 (2026-12-23): time incompleto também defende.
-- Rode depois da 0065. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0066_vaga_defendida_desfazer.sql.
--
-- Antes: quem ficava com menos de 5 no time de ataque (soltou ou trocou um deles) sumia da lista de adversários, da Temporada e
-- do #online, ninguém conseguia desafiar e os pontos ficavam protegidos. Dava para fazer de propósito.
-- Agora, quem já registrou um time sempre pode ser desafiado, e defende com o primeiro destes que tiver 5 Pokémon:
--   1. o time de defesa;
--   2. o time de ataque;
--   3. o que sobrou do time de ataque, com as vagas preenchidas pelos Pokémon de nível mais alto do PC (empate: o mais novo).
-- Só fica de fora quem nunca registrou um time ou tem menos de 5 Pokémon no PC.
-- As vagas são calculadas na hora: o time registrado não muda, e quem está incompleto continua sem poder desafiar.
-- Na Copa, a vitória sem luta fica só para o rival que não tem 5 Pokémon.

create or replace view public.pokehub_defense_teams with (security_invoker = true) as
select t.profile_id, cardinality(t.def_catches) = 5 as own,
  case when cardinality(t.def_catches) = 5 then t.def_catches when cardinality(t.catches) = 5 then t.catches else t.catches || f.catches end as catches,
  case when cardinality(t.def_catches) = 5 then t.def_species when cardinality(t.catches) = 5 then t.species else t.species || f.species end as species,
  case when cardinality(t.def_catches) = 5 then t.def_shiny when cardinality(t.catches) = 5 then t.shiny else t.shiny || f.shiny end as shiny
from public.pokehub_teams t
left join lateral (
  select coalesce(array_agg(c.id order by c.level desc, c.id desc), '{}') as catches,
         coalesce(array_agg(c.species order by c.level desc, c.id desc), '{}') as species,
         coalesce(array_agg(c.shiny order by c.level desc, c.id desc), '{}') as shiny
  from (select x.id, x.species, x.shiny, x.level from public.pokehub_catches x
        where x.profile_id = t.profile_id and x.id <> all (t.catches)
        order by x.level desc, x.id desc limit greatest(0, 5 - cardinality(t.catches))) c
) f on cardinality(t.def_catches) <> 5 and cardinality(t.catches) < 5;

create or replace view public.pokehub_team_board with (security_invoker = true) as
select t.profile_id, p.nickname, p.avatar, d.species, d.shiny, t.atk_wins, t.atk_losses, t.def_wins, t.def_losses, t.rating, t.updated_at, p.title
from public.pokehub_teams t join public.pokehub_defense_teams d on d.profile_id = t.profile_id join public.pokehub_profiles p on p.id = t.profile_id
where cardinality(d.catches) = 5;

create or replace view public.pokehub_pvp_board with (security_invoker = true) as
select t.profile_id, p.nickname, p.avatar, t.rating,
       t.atk_wins + t.def_wins as wins, t.atk_losses + t.def_losses as losses,
       d.species, d.shiny, cardinality(d.catches) = 5 as has_team,
       rank() over (order by t.rating desc) as position, p.title
from public.pokehub_teams t join public.pokehub_defense_teams d on d.profile_id = t.profile_id join public.pokehub_profiles p on p.id = t.profile_id
where t.atk_wins + t.atk_losses + t.def_wins + t.def_losses > 0;

create or replace function public.pokehub_duel_start(p_profile uuid, p_secret text, p_opponent uuid)
 RETURNS TABLE(duel_id bigint, my_team integer[], their_team integer[], nickname text, avatar integer, abandoned boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me public.pokehub_teams; v_def int[]; v_id bigint; v_ab boolean; v_nick text; v_av int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_opponent is null or p_opponent = p_profile then raise exception 'escolha outro treinador' using errcode = '22023'; end if;
  select * into me from public.pokehub_teams t where t.profile_id = p_profile;
  if not found or cardinality(me.catches) <> 5 then raise exception 'registre seu time primeiro' using errcode = 'P0001'; end if;
  select x.species into v_def from public.pokehub_defense_teams x where x.profile_id = p_opponent;
  if not found or cardinality(v_def) <> 5 then raise exception 'adversario sem time' using errcode = 'P0001'; end if;
  perform public.pokehub_duel_sync();
  v_ab := public.pokehub_duel_abandon(p_profile);
  insert into public.pokehub_duels (challenger, defender, challenger_team, defender_team)
  values (p_profile, p_opponent, me.species, v_def) returning id into v_id;
  select p.nickname, p.avatar into v_nick, v_av from public.pokehub_profiles p where p.id = p_opponent;
  return query select v_id, me.species, v_def, v_nick, v_av, v_ab;
end $function$;

create or replace function public.pokehub_season_json(p_profile uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    -- adversários que podem ser desafiados; done = já valeu ponto contra ele hoje
    'rivals', (select coalesce(jsonb_agg(q.j order by q.done, q.rating desc), '[]'::jsonb) from (
        select x.done, x.rating, jsonb_build_object('profile_id', x.profile_id, 'nickname', x.nickname, 'avatar', x.avatar, 'rating', x.rating,
          'species', x.species, 'shiny', x.shiny, 'done', x.done, 'win', case when x.strong then 15 else 10 end) as j
        from (select t.profile_id, p.nickname, p.avatar, t.rating, df.species, df.shiny,
            t.rating > coalesce((select m.rating from public.pokehub_teams m where m.profile_id = p_profile), 1000)
              and round(32 * (1 - 1 / (1 + power(10::numeric, (t.rating - coalesce((select m.rating from public.pokehub_teams m where m.profile_id = p_profile), 1000)) / 400.0)))) > 16 as strong,
            exists (select 1 from public.pokehub_duels d where d.challenger = p_profile and d.defender = t.profile_id and d.rated
              and d.started_at >= public.pokehub_br_today()::timestamp at time zone 'America/Sao_Paulo') as done
          from public.pokehub_teams t join public.pokehub_defense_teams df on df.profile_id = t.profile_id join public.pokehub_profiles p on p.id = t.profile_id
          where cardinality(df.catches) = 5 and t.profile_id <> p_profile) x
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
$function$;

create or replace function public.pokehub_cup_start(p_profile uuid, p_secret text, p_match bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.pokehub_cup_matches; v_now timestamptz := public.pokehub_cup_clock(); y public.pokehub_cup_plays; v_foe uuid; v_cpu int; me public.pokehub_teams; r record; c jsonb;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_cup_sync();
  select * into m from public.pokehub_cup_matches x where x.id = p_match and p_profile in (x.a_id, x.b_id) for update;
  if not found then raise exception 'luta nao encontrada' using errcode = 'P0001'; end if;
  if m.winner is not null or v_now < public.pokehub_cup_at(m.week + 3 + m.round) or v_now >= public.pokehub_cup_at(m.week + 4 + m.round) then
    raise exception 'fora do dia' using errcode = 'P0001'; end if;
  select * into me from public.pokehub_teams t where t.profile_id = p_profile;
  if not found or cardinality(me.catches) <> 5 then raise exception 'registre seu time primeiro' using errcode = 'P0001'; end if;
  select * into y from public.pokehub_cup_plays p where p.match_id = p_match and p.profile_id = p_profile;
  if found and (y.ended_at is not null or y.starts >= 2) then raise exception 'luta ja usada' using errcode = 'P0001'; end if;
  if m.a_id = p_profile then v_foe := m.b_id; v_cpu := m.b_cpu; else v_foe := m.a_id; v_cpu := m.a_cpu; end if;
  -- o rival não tem 5 Pokémon no PC (ou saiu do jogo): vitória sem luta
  if v_cpu is null and not exists (select 1 from public.pokehub_defense_teams t where t.profile_id = v_foe and cardinality(t.catches) = 5) then
    insert into public.pokehub_cup_plays (match_id, profile_id, ended_at, won, wo, standing, hp, kos, dmg, score) values (p_match, p_profile, now(), true, true, 5, 100, 5, 100, 1600)
    on conflict (match_id, profile_id) do update set ended_at = now(), won = true, wo = true, standing = 5, hp = 100, kos = 5, dmg = 100, score = 1600;
    perform public.pokehub_cup_sync();
    return jsonb_build_object('wo', true, 'state', public.pokehub_cup_json(p_profile));
  end if;
  if v_cpu is null then
    select * into r from public.pokehub_duel_start(p_profile, p_secret, v_foe);
    c := jsonb_build_object('duel_id', r.duel_id, 'my_team', to_jsonb(r.my_team), 'their_team', to_jsonb(r.their_team), 'nickname', r.nickname, 'avatar', r.avatar, 'opp', v_foe);
  else
    select jsonb_build_object('duel_id', null, 'my_team', to_jsonb(me.species), 'their_team', x->'species', 'nickname', x->>'name', 'avatar', (x->>'avatar')::int, 'opp', null)
    into c from jsonb_array_elements(public.pokehub_cup_cpus()) x where (x->>'n')::int = v_cpu;
  end if;
  insert into public.pokehub_cup_plays as p (match_id, profile_id, duel_id) values (p_match, p_profile, (c->>'duel_id')::bigint)
  on conflict (match_id, profile_id) do update set starts = p.starts + 1, started_at = now(), duel_id = excluded.duel_id;
  return c || jsonb_build_object('match', p_match, 'round', m.round);
end $function$;

create or replace function public.pokehub_online(p_limit integer DEFAULT 60)
 RETURNS TABLE(profile_id uuid, nickname text, avatar integer, title text, place text, last_seen timestamp with time zone, since timestamp with time zone, has_team boolean, rating integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.id, p.nickname, p.avatar, p.title, x.place, x.last_seen, x.since,
    coalesce(cardinality(d.catches) = 5, false), t.rating
  from public.pokehub_presence x
  join public.pokehub_profiles p on p.id = x.profile_id
  left join public.pokehub_teams t on t.profile_id = x.profile_id
  left join public.pokehub_defense_teams d on d.profile_id = x.profile_id
  where x.last_seen > now() - interval '3 minutes'
  order by x.since asc
  limit greatest(1, least(coalesce(p_limit, 60), 200));
$function$;

notify pgrst, 'reload schema';
