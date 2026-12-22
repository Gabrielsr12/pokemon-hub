-- v79 (2026-12-22): Temporada mensal das batalhas entre amigos (#temporada).
-- Rode depois da 0054. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0055_temporada_desfazer.sql.
--
-- Uma temporada = um mês de Brasília. A primeira é dezembro de 2026 e já conta os duelos feitos desde o dia 1.
-- Os pontos da temporada saem direto do histórico (pokehub_duels), só dos duelos que valeram para o ranking
-- (o 1º do dia contra cada adversário). Nunca diminuem e não mexem nos pontos de batalha (rating), que são da carreira:
--   * vencer atacando: 10; contra alguém com mais pontos de batalha: 15
--   * perder atacando: 3 (desistir: 0)
--   * defender com sucesso: 5
-- 5 faixas (Bronze a Mestre) pagam na hora em que são alcançadas. Quando o mês vira, a classificação é gravada em
-- pokehub_season_final na primeira visita, e o pódio (1º a 3º, com pelo menos 20 pontos) tem prêmio extra.
-- Prêmio não resgatado continua guardado depois da virada.

create table if not exists public.pokehub_season_final (
  season date not null,
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  pos int not null,
  points int not null,
  wins int not null,
  losses int not null,
  defenses int not null,
  species int[] not null default '{}',
  shiny boolean[] not null default '{}',
  at timestamptz not null default now(),
  primary key (season, profile_id)
);
alter table public.pokehub_season_final enable row level security;
revoke all on public.pokehub_season_final from anon, authenticated;

create table if not exists public.pokehub_season_claims (
  season date not null,
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  prize text not null,                       -- 'faixa1' a 'faixa5' ou 'podio'
  at timestamptz not null default now(),
  primary key (season, profile_id, prize)
);
alter table public.pokehub_season_claims enable row level security;
revoke all on public.pokehub_season_claims from anon, authenticated;

create index if not exists pokehub_duels_rated_ended_idx on public.pokehub_duels (ended_at) where rated;

create or replace function public.pokehub_season_first()
returns date language sql immutable set search_path = '' as $$ select date '2026-12-01' $$;
create or replace function public.pokehub_season_now()
returns date language sql stable set search_path = '' as $$ select date_trunc('month', public.pokehub_br_today()::timestamp)::date $$;
-- início da temporada em horário de Brasília
create or replace function public.pokehub_season_at(p_season date)
returns timestamptz language sql stable set search_path = '' as $$ select p_season::timestamp at time zone 'America/Sao_Paulo' $$;

-- faixas e pódio: pontos e prêmios
create or replace function public.pokehub_season_tiers()
returns jsonb language sql immutable set search_path = '' as $$
  select '[{"n":1,"name":"Bronze","pts":20,"rw":[{"kind":"coins","qty":100},{"kind":"great","qty":3}]},
    {"n":2,"name":"Prata","pts":60,"rw":[{"kind":"coins","qty":200},{"kind":"ultra","qty":3}]},
    {"n":3,"name":"Ouro","pts":120,"rw":[{"kind":"coins","qty":400},{"kind":"diamonds","qty":1}]},
    {"n":4,"name":"Platina","pts":200,"rw":[{"kind":"coins","qty":600},{"kind":"diamonds","qty":2}]},
    {"n":5,"name":"Mestre","pts":300,"rw":[{"kind":"coins","qty":1000},{"kind":"diamonds","qty":3}]}]'::jsonb;
$$;
create or replace function public.pokehub_season_podium()
returns jsonb language sql immutable set search_path = '' as $$
  select '[{"pos":1,"rw":[{"kind":"coins","qty":1500},{"kind":"diamonds","qty":5}]},
    {"pos":2,"rw":[{"kind":"coins","qty":900},{"kind":"diamonds","qty":3}]},
    {"pos":3,"rw":[{"kind":"coins","qty":500},{"kind":"diamonds","qty":1}]}]'::jsonb;
$$;

-- classificação de um mês, direto dos duelos. Empate: mais vitórias atacando; depois, quem chegou antes.
create or replace function public.pokehub_season_rows(p_season date)
returns table (profile_id uuid, points int, wins int, losses int, defenses int, pos int)
language sql stable security definer set search_path = '' as $$
  with d as (
    select x.* from public.pokehub_duels x
    where x.rated and x.ended_at >= public.pokehub_season_at(p_season)
      and x.ended_at < public.pokehub_season_at((p_season + interval '1 month')::date)
  ), ev as (
    select d.challenger as pid, d.ended_at,
      case when d.won and d.rating_delta > 16 then 15 when d.won then 10 when d.result = 'derrota' then 3 else 0 end as p,
      d.won::int as w, (not d.won)::int as l, 0 as df from d
    union all
    select d.defender, d.ended_at, case when d.won then 0 else 5 end, 0, 0, (not d.won)::int from d
  ), s as (
    select ev.pid, sum(ev.p)::int as points, sum(ev.w)::int as wins, sum(ev.l)::int as losses, sum(ev.df)::int as defenses,
      max(ev.ended_at) filter (where ev.p > 0) as last_at
    from ev group by ev.pid having sum(ev.p) > 0
  )
  select s.pid, s.points, s.wins, s.losses, s.defenses,
    row_number() over (order by s.points desc, s.wins desc, s.last_at, s.pid)::int from s;
$$;

-- grava a classificação dos meses que já terminaram (uma vez por mês, na primeira visita)
create or replace function public.pokehub_season_close()
returns void language plpgsql security definer set search_path = '' as $$
declare v date;
begin
  for v in select g::date from generate_series(public.pokehub_season_first()::timestamp, public.pokehub_season_now()::timestamp - interval '1 month', interval '1 month') g
           where not exists (select 1 from public.pokehub_season_final f where f.season = g::date) loop
    -- 5 min de folga para um duelo que fechou bem na virada
    continue when now() < public.pokehub_season_at((v + interval '1 month')::date) + interval '5 minutes';
    perform pg_advisory_xact_lock(hashtext('pokehub_season_close'));
    insert into public.pokehub_season_final (season, profile_id, pos, points, wins, losses, defenses, species, shiny)
    select v, r.profile_id, r.pos, r.points, r.wins, r.losses, r.defenses, coalesce(t.species, '{}'), coalesce(t.shiny, '{}')
    from public.pokehub_season_rows(v) r left join public.pokehub_teams t on t.profile_id = r.profile_id
    where not exists (select 1 from public.pokehub_season_final f where f.season = v)
    on conflict do nothing;
  end loop;
end $$;

-- prêmios liberados e ainda não resgatados deste treinador (temporada atual e anteriores)
create or replace function public.pokehub_season_pending(p_profile uuid)
returns table (season date, prize text, label text, rw jsonb)
language sql stable security definer set search_path = '' as $$
  with pts as (
    select public.pokehub_season_now() as season, r.points, null::int as pos
    from public.pokehub_season_rows(public.pokehub_season_now()) r where r.profile_id = p_profile
    union all
    select f.season, f.points, f.pos from public.pokehub_season_final f where f.profile_id = p_profile
  ), pr as (
    select pts.season, 'faixa' || (t->>'n') as prize, 'Faixa ' || (t->>'name') as label, t->'rw' as rw, (t->>'n')::int as o
    from pts, jsonb_array_elements(public.pokehub_season_tiers()) t where pts.points >= (t->>'pts')::int
    union all
    select pts.season, 'podio', pts.pos || 'º lugar', t->'rw', 9
    from pts, jsonb_array_elements(public.pokehub_season_podium()) t where pts.pos = (t->>'pos')::int and pts.points >= 20
  )
  select pr.season, pr.prize, pr.label, pr.rw from pr
  where not exists (select 1 from public.pokehub_season_claims c where c.season = pr.season and c.profile_id = p_profile and c.prize = pr.prize)
  order by pr.season, pr.o;
$$;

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
        'species', coalesce(t.species, '{}'), 'shiny', coalesce(t.shiny, '{}')) order by r.pos), '[]'::jsonb)
      from r join public.pokehub_profiles p on p.id = r.profile_id left join public.pokehub_teams t on t.profile_id = r.profile_id where r.pos <= 50),
    -- adversários com time completo; done = já valeu ponto contra ele hoje
    'rivals', (select coalesce(jsonb_agg(q.j order by q.done, q.rating desc), '[]'::jsonb) from (
        select x.done, x.rating, jsonb_build_object('profile_id', x.profile_id, 'nickname', x.nickname, 'avatar', x.avatar, 'rating', x.rating,
          'species', x.species, 'shiny', x.shiny, 'done', x.done, 'win', case when x.strong then 15 else 10 end) as j
        from (select t.profile_id, p.nickname, p.avatar, t.rating, t.species, t.shiny,
            t.rating > coalesce((select m.rating from public.pokehub_teams m where m.profile_id = p_profile), 1000)
              and round(32 * (1 - 1 / (1 + power(10::numeric, (t.rating - coalesce((select m.rating from public.pokehub_teams m where m.profile_id = p_profile), 1000)) / 400.0)))) > 16 as strong,
            exists (select 1 from public.pokehub_duels d where d.challenger = p_profile and d.defender = t.profile_id and d.rated
              and d.ended_at >= public.pokehub_br_today()::timestamp at time zone 'America/Sao_Paulo') as done
          from public.pokehub_teams t join public.pokehub_profiles p on p.id = t.profile_id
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

create or replace function public.pokehub_season_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_season_close();
  return public.pokehub_season_json(p_profile);
end $$;

-- resgata tudo o que está liberado
create or replace function public.pokehub_season_claim(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r record; e jsonb; v_got jsonb := '[]'::jsonb;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_season_close();
  for r in select * from public.pokehub_season_pending(p_profile) loop
    insert into public.pokehub_season_claims (season, profile_id, prize) values (r.season, p_profile, r.prize) on conflict do nothing;
    continue when not found;                 -- outro toque já resgatou
    for e in select x from jsonb_array_elements(r.rw) x loop
      v_got := v_got || jsonb_build_array(public.pokehub_give(p_profile, e->>'kind', (e->>'qty')::int));
    end loop;
  end loop;
  return public.pokehub_season_json(p_profile) || jsonb_build_object('got', v_got, 'coins', public.pokehub_coins_add(p_profile, 0));
end $$;

revoke all on function public.pokehub_season_first() from public, anon, authenticated;
revoke all on function public.pokehub_season_now() from public, anon, authenticated;
revoke all on function public.pokehub_season_at(date) from public, anon, authenticated;
revoke all on function public.pokehub_season_tiers() from public, anon, authenticated;
revoke all on function public.pokehub_season_podium() from public, anon, authenticated;
revoke all on function public.pokehub_season_rows(date) from public, anon, authenticated;
revoke all on function public.pokehub_season_close() from public, anon, authenticated;
revoke all on function public.pokehub_season_pending(uuid) from public, anon, authenticated;
revoke all on function public.pokehub_season_json(uuid) from public, anon, authenticated;
revoke all on function public.pokehub_season_state(uuid, text) from public;
revoke all on function public.pokehub_season_claim(uuid, text) from public;
grant execute on function public.pokehub_season_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_season_claim(uuid, text) to anon, authenticated;

notify pgrst, 'reload schema';
