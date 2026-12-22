-- v84 (2026-12-22): Copa dos Amigos (#copa), o torneio de mata-mata da semana.
-- Rode depois da 0056. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0057_copa_desfazer.sql.
--
--   * Uma copa por semana, no horário de Brasília: inscrição de segunda a quinta, quartas na sexta, semifinal no sábado, final no domingo.
--   * Até 4 inscritos = chave de 4 (começa na semifinal); de 5 a 8 = chave de 8. Com 9 ou mais, várias chaves, cada uma com o seu campeão.
--   * Vaga que sobra vira um morador da vila (CPU), então a copa acontece mesmo com 1 inscrito. A chave é montada pelos pontos de batalha.
--   * Amigo contra amigo: cada um ataca o time registrado do outro uma vez no dia. Passa quem foi melhor:
--       vitória = 1000 + 100 por Pokémon de pé + % de vida do time; derrota = 100 por nocaute + % de vida tirada (sempre menos de 1000).
--       Quem não luta perde para quem lutou. Empate (ou ninguém lutou): passa quem tinha mais pontos de batalha na montagem da chave.
--   * Contra morador: quem vence passa; quem perde ou não luta sai.
--   * Uma luta por rodada. Se ela for interrompida, dá para recomeçar uma vez.
--   * Contra amigo, a luta também é um duelo normal (pokehub_duel_start/end): vale ranking, temporada, missões e PokéMoedas.
--   * Nada roda em segundo plano: pokehub_cup_sync monta a chave e fecha as rodadas vencidas na primeira visita. A rodada fecha
--     15 min depois da meia-noite, para dar tempo a quem começou a luta antes dela.

create table if not exists public.pokehub_cups (
  week date primary key,                     -- segunda-feira
  drawn_at timestamptz not null default now(),
  done_at timestamptz
);
create table if not exists public.pokehub_cup_entries (
  week date not null,
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  at timestamptz not null default now(),
  grp int, seed int,                         -- preenchidos quando a chave é montada
  claimed_at timestamptz,
  primary key (week, profile_id)
);
create table if not exists public.pokehub_cup_matches (
  id bigint generated always as identity primary key,
  week date not null references public.pokehub_cups(week) on delete cascade,
  grp int not null,
  round int not null check (round between 1 and 3),   -- 1 quartas, 2 semifinal, 3 final
  slot int not null,
  a_id uuid references public.pokehub_profiles(id) on delete set null, a_cpu int, a_seed int not null,
  b_id uuid references public.pokehub_profiles(id) on delete set null, b_cpu int, b_seed int not null,
  winner char(1) check (winner in ('a', 'b')),
  decided_at timestamptz,
  unique (week, grp, round, slot)
);
create table if not exists public.pokehub_cup_plays (
  match_id bigint not null references public.pokehub_cup_matches(id) on delete cascade,
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  duel_id bigint,
  starts int not null default 1,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  won boolean, wo boolean not null default false,
  standing int, hp int, kos int, dmg int, score int,
  primary key (match_id, profile_id)
);
alter table public.pokehub_cups enable row level security;
alter table public.pokehub_cup_entries enable row level security;
alter table public.pokehub_cup_matches enable row level security;
alter table public.pokehub_cup_plays enable row level security;
revoke all on public.pokehub_cups, public.pokehub_cup_entries, public.pokehub_cup_matches, public.pokehub_cup_plays from anon, authenticated;

-- relógio da copa (separado para poder testar a semana inteira num banco local)
create or replace function public.pokehub_cup_clock()
returns timestamptz language sql stable set search_path = '' as $$ select now() $$;
create or replace function public.pokehub_cup_week()
returns date language sql stable set search_path = '' as $$
  select date_trunc('week', public.pokehub_cup_clock() at time zone 'America/Sao_Paulo')::date $$;
create or replace function public.pokehub_cup_at(p_day date)
returns timestamptz language sql stable set search_path = '' as $$ select p_day::timestamp at time zone 'America/Sao_Paulo' $$;

-- moradores que completam a chave, do time mais forte para o mais fraco
create or replace function public.pokehub_cup_cpus()
returns jsonb language sql immutable set search_path = '' as $$
  select '[{"n":1,"name":"Veterano Anselmo","avatar":3003,"species":[149,248,376,445,373]},
    {"n":2,"name":"Agente Duarte","avatar":3004,"species":[94,197,461,625,430]},
    {"n":3,"name":"Nadador Caio","avatar":3005,"species":[130,131,350,9,121]},
    {"n":4,"name":"Treinadora Lívia","avatar":3006,"species":[282,196,65,36,468]},
    {"n":5,"name":"Pesquisadora Íris","avatar":3008,"species":[462,474,233,479,181]},
    {"n":6,"name":"Pescador Zeca","avatar":3007,"species":[340,186,272,171,99]}]'::jsonb;
$$;
create or replace function public.pokehub_cup_prizes()
returns jsonb language sql immutable set search_path = '' as $$
  select '[{"place":1,"name":"Campeão","rw":[{"kind":"coins","qty":800},{"kind":"diamonds","qty":2}]},
    {"place":2,"name":"Vice","rw":[{"kind":"coins","qty":500},{"kind":"diamonds","qty":1}]},
    {"place":3,"name":"Semifinal","rw":[{"kind":"coins","qty":250},{"kind":"ultra","qty":2}]},
    {"place":4,"name":"Participou","rw":[{"kind":"coins","qty":100}]}]'::jsonb;
$$;

-- monta a chave de uma semana cuja inscrição já fechou
create or replace function public.pokehub_cup_draw(p_week date)
returns void language plpgsql security definer set search_path = '' as $$
declare n int; g int; v_groups int; k int; v_size int; v_cpu int[]; i int; s1 int; s2 int; v_pairs int[];
begin
  -- quem ficou sem time completo até o fechamento sai da lista
  delete from public.pokehub_cup_entries e where e.week = p_week
    and not exists (select 1 from public.pokehub_teams t where t.profile_id = e.profile_id and cardinality(t.catches) = 5);
  insert into public.pokehub_cups (week) values (p_week);
  select count(*) into n from public.pokehub_cup_entries e where e.week = p_week;
  if n = 0 then update public.pokehub_cups c set done_at = now() where c.week = p_week; return; end if;
  v_groups := ceil(n / 8.0);
  update public.pokehub_cup_entries e set grp = q.g, seed = q.s from (
    select z.profile_id, z.g, row_number() over (partition by z.g order by z.r)::int as s from (
      select x.profile_id, x.r, (x.r - 1) % v_groups + 1 as g from (
        select e2.profile_id, row_number() over (order by t.rating desc, e2.at, e2.profile_id)::int as r
        from public.pokehub_cup_entries e2 join public.pokehub_teams t on t.profile_id = e2.profile_id where e2.week = p_week) x) z) q
  where e.week = p_week and e.profile_id = q.profile_id;
  for g in 1..v_groups loop
    select count(*) into k from public.pokehub_cup_entries e where e.week = p_week and e.grp = g;
    v_size := case when k <= 4 then 4 else 8 end;
    -- sorteio dos moradores (muda a cada semana), do mais forte para o mais fraco
    select array_agg(y.c order by y.c) into v_cpu from (
      select c from generate_series(1, jsonb_array_length(public.pokehub_cup_cpus())) c order by md5(p_week::text || '-' || g || '-' || c) limit v_size - k) y;
    v_pairs := case when v_size = 4 then array[1,4, 2,3] else array[1,8, 4,5, 2,7, 3,6] end;
    for i in 1..v_size / 2 loop
      s1 := v_pairs[i * 2 - 1]; s2 := v_pairs[i * 2];
      insert into public.pokehub_cup_matches (week, grp, round, slot, a_id, a_cpu, a_seed, b_id, b_cpu, b_seed)
      values (p_week, g, case when v_size = 4 then 2 else 1 end, i,
        (select e.profile_id from public.pokehub_cup_entries e where e.week = p_week and e.grp = g and e.seed = s1), case when s1 > k then v_cpu[s1 - k] end, s1,
        (select e.profile_id from public.pokehub_cup_entries e where e.week = p_week and e.grp = g and e.seed = s2), case when s2 > k then v_cpu[s2 - k] end, s2);
    end loop;
  end loop;
end $$;

-- monta chaves e decide o que já dá para decidir; roda no começo de cada chamada
create or replace function public.pokehub_cup_sync()
returns void language plpgsql security definer set search_path = '' as $$
declare v_now timestamptz := public.pokehub_cup_clock(); v date; m record; pa int; pb int; w char(1); v_over boolean; v_new boolean;
begin
  perform pg_advisory_xact_lock(hashtext('pokehub_cup_sync'));
  for v in select distinct e.week from public.pokehub_cup_entries e
           where not exists (select 1 from public.pokehub_cups c where c.week = e.week) and v_now >= public.pokehub_cup_at(e.week + 4) order by 1 loop
    perform public.pokehub_cup_draw(v);
  end loop;
  loop
    v_new := false;
    for m in select x.* from public.pokehub_cup_matches x where x.winner is null order by x.week, x.grp, x.round, x.slot loop
      continue when v_now < public.pokehub_cup_at(m.week + 3 + m.round);        -- o dia desta rodada ainda não chegou
      v_over := v_now >= public.pokehub_cup_at(m.week + 4 + m.round) + interval '15 minutes';
      select p.score into pa from public.pokehub_cup_plays p where p.match_id = m.id and p.profile_id = m.a_id and p.ended_at is not null;
      select p.score into pb from public.pokehub_cup_plays p where p.match_id = m.id and p.profile_id = m.b_id and p.ended_at is not null;
      w := null;
      if m.a_cpu is not null and m.b_cpu is not null then
        w := case when md5(m.id::text || m.week::text) < '8' then 'a' else 'b' end;
      elsif m.b_cpu is not null then
        if pa is not null or v_over then w := case when pa >= 1000 then 'a' else 'b' end; end if;
      elsif m.a_cpu is not null then
        if pb is not null or v_over then w := case when pb >= 1000 then 'b' else 'a' end; end if;
      elsif (pa is not null and pb is not null) or v_over then
        w := case when coalesce(pa, -1) > coalesce(pb, -1) then 'a' when coalesce(pa, -1) < coalesce(pb, -1) then 'b'
                  when m.a_seed < m.b_seed then 'a' else 'b' end;
      end if;
      continue when w is null;
      update public.pokehub_cup_matches x set winner = w, decided_at = now() where x.id = m.id;
      v_new := true;
    end loop;
    -- as duas lutas de um par decididas: abre a da rodada seguinte
    insert into public.pokehub_cup_matches (week, grp, round, slot, a_id, a_cpu, a_seed, b_id, b_cpu, b_seed)
    select x.week, x.grp, x.round + 1, (x.slot + 1) / 2,
      case when x.winner = 'a' then x.a_id else x.b_id end, case when x.winner = 'a' then x.a_cpu else x.b_cpu end, case when x.winner = 'a' then x.a_seed else x.b_seed end,
      case when y.winner = 'a' then y.a_id else y.b_id end, case when y.winner = 'a' then y.a_cpu else y.b_cpu end, case when y.winner = 'a' then y.a_seed else y.b_seed end
    from public.pokehub_cup_matches x join public.pokehub_cup_matches y on y.week = x.week and y.grp = x.grp and y.round = x.round and y.slot = x.slot + 1
    where x.round < 3 and x.slot % 2 = 1 and x.winner is not null and y.winner is not null
      and exists (select 1 from public.pokehub_cups c where c.week = x.week and c.done_at is null)
    on conflict (week, grp, round, slot) do nothing;
    if found then v_new := true; end if;
    exit when not v_new;
  end loop;
  update public.pokehub_cups c set done_at = now() where c.done_at is null
    and not exists (select 1 from public.pokehub_cup_matches x where x.week = c.week and x.winner is null)
    and exists (select 1 from public.pokehub_cup_matches x where x.week = c.week and x.round = 3);
end $$;

-- lugar final de quem já terminou a copa (campeão, ou perdeu uma luta). Só entra quem lutou pelo menos uma vez.
create or replace function public.pokehub_cup_places(p_profile uuid)
returns table (week date, place int) language sql stable security definer set search_path = '' as $$
  select e.week, case when bool_or(m.round = 3 and w.me) then 1 when bool_or(m.round = 3) then 2 when bool_or(m.round = 2) then 3 else 4 end
  from public.pokehub_cup_entries e
  join public.pokehub_cup_matches m on m.week = e.week and p_profile in (m.a_id, m.b_id) and m.winner is not null
  cross join lateral (select (case when m.winner = 'a' then m.a_id else m.b_id end) is not distinct from p_profile as me) w
  where e.profile_id = p_profile
    and exists (select 1 from public.pokehub_cup_plays p join public.pokehub_cup_matches x on x.id = p.match_id
                where x.week = e.week and p.profile_id = p_profile and p.ended_at is not null and not p.wo)
  group by e.week having bool_or(not w.me) or bool_or(m.round = 3 and w.me);
$$;

create or replace function public.pokehub_cup_pending(p_profile uuid)
returns table (week date, place int, label text, rw jsonb) language sql stable security definer set search_path = '' as $$
  select l.week, l.place, x->>'name', x->'rw' from public.pokehub_cup_places(p_profile) l
  join public.pokehub_cup_entries e on e.week = l.week and e.profile_id = p_profile and e.claimed_at is null
  join jsonb_array_elements(public.pokehub_cup_prizes()) x on (x->>'place')::int = l.place order by l.week;
$$;

-- um lado da luta, como a tela mostra
create or replace function public.pokehub_cup_side(p_match bigint, p_id uuid, p_cpu int, p_seed int)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when p_cpu is not null then (select jsonb_build_object('cpu', p_cpu, 'seed', p_seed, 'nickname', c->>'name', 'avatar', (c->>'avatar')::int, 'species', c->'species', 'shiny', '[]'::jsonb)
      from jsonb_array_elements(public.pokehub_cup_cpus()) c where (c->>'n')::int = p_cpu)
    when p_id is null then jsonb_build_object('seed', p_seed, 'nickname', 'Saiu do jogo', 'species', '[]'::jsonb, 'shiny', '[]'::jsonb)
    else (select jsonb_build_object('id', p.id, 'seed', p_seed, 'nickname', p.nickname, 'avatar', p.avatar, 'species', coalesce(t.species, '{}'), 'shiny', coalesce(t.shiny, '{}'),
        'play', (select jsonb_build_object('ended', y.ended_at is not null, 'starts', y.starts, 'won', y.won, 'wo', y.wo, 'standing', y.standing, 'hp', y.hp, 'kos', y.kos, 'dmg', y.dmg, 'score', y.score)
                 from public.pokehub_cup_plays y where y.match_id = p_match and y.profile_id = p_id))
      from public.pokehub_profiles p left join public.pokehub_teams t on t.profile_id = p.id where p.id = p_id) end;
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
        'species', coalesce(t.species, '{}'), 'shiny', coalesce(t.shiny, '{}')) order by t.rating desc nulls last, e.at), '[]'::jsonb)
      from public.pokehub_cup_entries e join public.pokehub_profiles p on p.id = e.profile_id left join public.pokehub_teams t on t.profile_id = e.profile_id where e.week = s.w),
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

create or replace function public.pokehub_cup_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_cup_sync();
  return public.pokehub_cup_json(p_profile);
end $$;

-- p_in = true entra, false sai (só enquanto a inscrição está aberta)
create or replace function public.pokehub_cup_join(p_profile uuid, p_secret text, p_in boolean default true)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v date := public.pokehub_cup_week();
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_cup_sync();
  if public.pokehub_cup_clock() >= public.pokehub_cup_at(v + 4) then raise exception 'inscricao fechada' using errcode = 'P0001'; end if;
  if p_in then
    if not exists (select 1 from public.pokehub_teams t where t.profile_id = p_profile and cardinality(t.catches) = 5) then raise exception 'registre seu time primeiro' using errcode = 'P0001'; end if;
    insert into public.pokehub_cup_entries (week, profile_id) values (v, p_profile) on conflict do nothing;
  else
    delete from public.pokehub_cup_entries e where e.week = v and e.profile_id = p_profile;
  end if;
  return public.pokehub_cup_json(p_profile);
end $$;

-- abre (ou recomeça, uma vez) a luta de hoje
create or replace function public.pokehub_cup_start(p_profile uuid, p_secret text, p_match bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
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
  -- o rival desmontou o time (ou saiu do jogo): vitória sem luta
  if v_cpu is null and not exists (select 1 from public.pokehub_teams t where t.profile_id = v_foe and cardinality(t.catches) = 5) then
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
end $$;

-- fecha a luta. reason: null (valeu), 'sem_partida', 'rapido' ou 'tarde'
create or replace function public.pokehub_cup_end(p_profile uuid, p_secret text, p_match bigint, p_duel bigint, p_won boolean, p_standing int, p_hp int, p_kos int, p_dmg int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare y public.pokehub_cup_plays; r record; v_why text; v_duel jsonb;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_cup_sync();
  select * into y from public.pokehub_cup_plays p where p.match_id = p_match and p.profile_id = p_profile for update;
  if not found or y.ended_at is not null or y.duel_id is distinct from p_duel or now() - y.started_at > interval '3 hours' then v_why := 'sem_partida';
  elsif p_won and now() - y.started_at < interval '20 seconds' then v_why := 'rapido'; end if;
  -- o duelo contra amigo fecha de qualquer jeito, com o ranking e as moedas de sempre
  if y.duel_id is not null and y.duel_id = p_duel and y.ended_at is null then
    select * into r from public.pokehub_duel_end(p_profile, p_secret, p_duel, p_won);
    v_duel := to_jsonb(r); v_why := coalesce(v_why, r.reason);
  end if;
  if v_why is null and exists (select 1 from public.pokehub_cup_matches m where m.id = p_match and m.winner is not null) then v_why := 'tarde'; end if;
  if v_why is null then
    p_standing := case when p_won then least(greatest(coalesce(p_standing, 1), 1), 5) else 0 end;
    p_hp := case when p_won then least(greatest(coalesce(p_hp, 0), 0), 100) else 0 end;
    p_kos := case when p_won then 5 else least(greatest(coalesce(p_kos, 0), 0), 4) end;
    p_dmg := case when p_won then 100 else least(greatest(coalesce(p_dmg, 0), 0), 99) end;
    update public.pokehub_cup_plays p set ended_at = now(), won = p_won, standing = p_standing, hp = p_hp, kos = p_kos, dmg = p_dmg,
      score = case when p_won then 1000 + p_standing * 100 + p_hp else p_kos * 100 + p_dmg end
    where p.match_id = p_match and p.profile_id = p_profile;
    perform public.pokehub_cup_sync();
  end if;
  return jsonb_build_object('reason', v_why, 'duel', v_duel, 'state', public.pokehub_cup_json(p_profile));
end $$;

create or replace function public.pokehub_cup_claim(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r record; e jsonb; v_got jsonb := '[]'::jsonb;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_cup_sync();
  for r in select * from public.pokehub_cup_pending(p_profile) loop
    update public.pokehub_cup_entries x set claimed_at = now() where x.week = r.week and x.profile_id = p_profile and x.claimed_at is null;
    continue when not found;                 -- outro toque já resgatou
    for e in select x from jsonb_array_elements(r.rw) x loop
      v_got := v_got || jsonb_build_array(public.pokehub_give(p_profile, e->>'kind', (e->>'qty')::int));
    end loop;
  end loop;
  return public.pokehub_cup_json(p_profile) || jsonb_build_object('got', v_got, 'coins', public.pokehub_coins_add(p_profile, 0));
end $$;

revoke all on function public.pokehub_cup_clock() from public, anon, authenticated;
revoke all on function public.pokehub_cup_week() from public, anon, authenticated;
revoke all on function public.pokehub_cup_at(date) from public, anon, authenticated;
revoke all on function public.pokehub_cup_cpus() from public, anon, authenticated;
revoke all on function public.pokehub_cup_prizes() from public, anon, authenticated;
revoke all on function public.pokehub_cup_draw(date) from public, anon, authenticated;
revoke all on function public.pokehub_cup_sync() from public, anon, authenticated;
revoke all on function public.pokehub_cup_places(uuid) from public, anon, authenticated;
revoke all on function public.pokehub_cup_pending(uuid) from public, anon, authenticated;
revoke all on function public.pokehub_cup_side(bigint, uuid, int, int) from public, anon, authenticated;
revoke all on function public.pokehub_cup_json(uuid) from public, anon, authenticated;
revoke all on function public.pokehub_cup_state(uuid, text) from public;
revoke all on function public.pokehub_cup_join(uuid, text, boolean) from public;
revoke all on function public.pokehub_cup_start(uuid, text, bigint) from public;
revoke all on function public.pokehub_cup_end(uuid, text, bigint, bigint, boolean, int, int, int, int) from public;
revoke all on function public.pokehub_cup_claim(uuid, text) from public;
grant execute on function public.pokehub_cup_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_cup_join(uuid, text, boolean) to anon, authenticated;
grant execute on function public.pokehub_cup_start(uuid, text, bigint) to anon, authenticated;
grant execute on function public.pokehub_cup_end(uuid, text, bigint, bigint, boolean, int, int, int, int) to anon, authenticated;
grant execute on function public.pokehub_cup_claim(uuid, text) to anon, authenticated;

notify pgrst, 'reload schema';
