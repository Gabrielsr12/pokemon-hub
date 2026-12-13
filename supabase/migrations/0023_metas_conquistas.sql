-- POKE HUB 0023: metas da Pokédex, conquistas e títulos (dezembro de 2026)
-- Rode no SQL Editor depois do 0022. Pode ser rodado de novo sem problema.
--
-- 1) Pokédex registrada: toda espécie que já passou pelo seu PC (captura, ovo, Jardim, evolução ou troca) fica
--    registrada para sempre (pokehub_dex_caught), mesmo que o Pokémon seja solto ou trocado depois.
-- 2) Metas da Pokédex (resgate manual, PokéMoedas):
--    * por região (Kanto a Paldea): 10 espécies = 100, 50 espécies = 400, região completa = 2.000
--    * por tipo (18 tipos): 10 espécies = 100, 30 espécies = 300
--    * geral: 50 = 200, 100 = 500, 250 = 1.500, 500 = 3.000, 1.025 = 10.000
-- 3) Conquistas: liberadas automaticamente quando o treinador abre a tela (pokehub_achievements), cada uma
--    paga PokéMoedas uma vez e dá um TÍTULO. O título escolhido (pokehub_set_title) aparece no perfil,
--    no ranking de batalha, no ranking da Torre e na lista de adversários.

-- ============================================================================ POKÉDEX REGISTRADA
create table if not exists public.pokehub_dex_caught (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  species int not null,
  first_at timestamptz not null default now(),
  primary key (profile_id, species)
);
alter table public.pokehub_dex_caught enable row level security;
drop policy if exists "pokedex registrada visivel" on public.pokehub_dex_caught;
create policy "pokedex registrada visivel" on public.pokehub_dex_caught for select to anon, authenticated using (true);
revoke all on public.pokehub_dex_caught from anon, authenticated;
grant select on public.pokehub_dex_caught to anon, authenticated;

create or replace function public.pokehub_dex_on_catch()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.species between 1 and 1025 then
    insert into public.pokehub_dex_caught (profile_id, species) values (new.profile_id, new.species) on conflict do nothing;
  end if;
  return null;
end $$;
revoke all on function public.pokehub_dex_on_catch() from public, anon, authenticated;
drop trigger if exists pokehub_dex_on_catch on public.pokehub_catches;
create trigger pokehub_dex_on_catch after insert or update of species, profile_id on public.pokehub_catches
  for each row execute function public.pokehub_dex_on_catch();

-- quem já jogava: registra o que está no PC agora
insert into public.pokehub_dex_caught (profile_id, species, first_at)
select c.profile_id, c.species, min(c.caught_at) from public.pokehub_catches c where c.species between 1 and 1025 group by c.profile_id, c.species
on conflict do nothing;

create or replace function public.pokehub_gen(p_id int) returns int language sql immutable set search_path = '' as $$
  select case when p_id <= 151 then 1 when p_id <= 251 then 2 when p_id <= 386 then 3 when p_id <= 493 then 4 when p_id <= 649 then 5
              when p_id <= 721 then 6 when p_id <= 809 then 7 when p_id <= 905 then 8 else 9 end $$;
grant execute on function public.pokehub_gen(int) to anon, authenticated;

-- ============================================================================ METAS DA POKÉDEX
create or replace function public.pokehub_dex_goal_defs()
returns table (code text, grp text, param text, goal int, reward int, label text)
language sql immutable set search_path = '' as $$
  with reg(g, nome, total) as (values (1, 'Kanto', 151), (2, 'Johto', 100), (3, 'Hoenn', 135), (4, 'Sinnoh', 107), (5, 'Unova', 156),
                                      (6, 'Kalos', 72), (7, 'Alola', 88), (8, 'Galar', 96), (9, 'Paldea', 120)),
       tipos(t) as (values ('normal'), ('fire'), ('water'), ('grass'), ('electric'), ('ice'), ('fighting'), ('poison'), ('ground'),
                           ('flying'), ('psychic'), ('bug'), ('rock'), ('ghost'), ('dragon'), ('dark'), ('steel'), ('fairy'))
  select 'r' || r.g || '_' || k.k, 'regiao', r.g::text, coalesce(k.goal, r.total), k.reward,
         case when k.goal is null then 'Complete a Pokédex de ' || r.nome || ' (' || r.total || ')' else 'Registre ' || k.goal || ' espécies de ' || r.nome end
  from reg r cross join (values ('10', 10, 100), ('50', 50, 400), ('all', null::int, 2000)) k(k, goal, reward)
  union all
  select 't_' || t.t || '_' || k.goal, 'tipo', t.t, k.goal, k.reward, 'Registre ' || k.goal || ' espécies do tipo ' || public.pokehub_type_pt(t.t)
  from tipos t cross join (values (10, 100), (30, 300)) k(goal, reward)
  union all
  select 'all_' || k.goal, 'geral', '', k.goal, k.reward, 'Registre ' || k.goal || ' espécies na Pokédex'
  from (values (50, 200), (100, 500), (250, 1500), (500, 3000), (1025, 10000)) k(goal, reward)
$$;

create table if not exists public.pokehub_dex_claims (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  code text not null, reward int not null default 0, claimed_at timestamptz not null default now(),
  primary key (profile_id, code)
);
alter table public.pokehub_dex_claims enable row level security;
revoke all on public.pokehub_dex_claims from anon, authenticated;

create or replace function public.pokehub_dex_goals_json(p_profile uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb; v_total int;
begin
  select count(*) into v_total from public.pokehub_dex_caught d where d.profile_id = p_profile;
  with mine as (select d.species, public.pokehub_gen(d.species) as g, s.t1, s.t2 from public.pokehub_dex_caught d
                left join public.pokehub_species s on s.id = d.species where d.profile_id = p_profile)
  select coalesce(jsonb_agg(jsonb_build_object('code', x.code, 'grp', x.grp, 'param', x.param, 'goal', x.goal, 'reward', x.reward, 'label', x.label,
      'have', least(x.goal, x.have), 'claimed', x.claimed) order by x.grp desc, x.code), '[]'::jsonb) into v
  from (
    select d.*,
      case d.grp when 'regiao' then (select count(*) from mine m where m.g = d.param::int)
                 when 'tipo' then (select count(*) from mine m where m.t1 = d.param or m.t2 = d.param)
                 else v_total end::int as have,
      exists (select 1 from public.pokehub_dex_claims c where c.profile_id = p_profile and c.code = d.code) as claimed
    from public.pokehub_dex_goal_defs() d) x;
  return jsonb_build_object('goals', v, 'total', v_total, 'coins', (select w.coins from public.pokehub_wallet w where w.profile_id = p_profile));
end $$;
revoke all on function public.pokehub_dex_goals_json(uuid) from public, anon, authenticated;

drop function if exists public.pokehub_dex_goals(uuid, text);
create function public.pokehub_dex_goals(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_wallet_lock(p_profile);
  return public.pokehub_dex_goals_json(p_profile);
end $$;

drop function if exists public.pokehub_dex_goal_claim(uuid, text, text);
create function public.pokehub_dex_goal_claim(p_profile uuid, p_secret text, p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g jsonb;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select e into g from jsonb_array_elements(public.pokehub_dex_goals_json(p_profile)->'goals') e where e->>'code' = p_code;
  if g is null then raise exception 'meta invalida' using errcode = 'P0001'; end if;
  if (g->>'claimed')::boolean then raise exception 'ja resgatada' using errcode = 'P0001'; end if;
  if (g->>'have')::int < (g->>'goal')::int then raise exception 'meta incompleta' using errcode = 'P0001'; end if;
  insert into public.pokehub_dex_claims (profile_id, code, reward) values (p_profile, p_code, (g->>'reward')::int);
  perform public.pokehub_coins_add(p_profile, (g->>'reward')::int);
  return public.pokehub_dex_goals_json(p_profile) || jsonb_build_object('gained', (g->>'reward')::int);
end $$;

-- ============================================================================ CONQUISTAS E TÍTULOS
alter table public.pokehub_profiles add column if not exists title text;
grant select (title) on public.pokehub_profiles to anon, authenticated;

create or replace function public.pokehub_ach_defs()
returns table (code text, metric text, goal int, reward int, title text, label text)
language sql immutable set search_path = '' as $$
  select * from (values
    ('catch_1',    'catch',    1,    50, 'Novato',            'Capture o seu primeiro Pokémon'),
    ('catch_100',  'catch',  100,   300, 'Caçador',           'Capture 100 Pokémon'),
    ('catch_1000', 'catch', 1000,  2000, 'Lenda da Captura',  'Capture 1.000 Pokémon'),
    ('dex_50',     'dex',     50,   200, 'Colecionador',      'Registre 50 espécies na Pokédex'),
    ('dex_250',    'dex',    250,   800, 'Pesquisador',       'Registre 250 espécies na Pokédex'),
    ('dex_600',    'dex',    600,  3000, 'Mestre Pokédex',    'Registre 600 espécies na Pokédex'),
    ('shiny_1',    'shiny',    1,   300, 'Brilhante',         'Capture um Pokémon brilhante'),
    ('shiny_10',   'shiny',   10,  1500, 'Caçador de Brilho', 'Capture 10 Pokémon brilhantes'),
    ('badges_8',   'badges',   8,   500, 'Desafiante',        'Conquiste as 8 insígnias'),
    ('league_1',   'league',   1,  1000, 'Campeão',           'Vença a Liga Pokémon'),
    ('duel_10',    'duel',    10,   400, 'Duelista',          'Vença 10 duelos contra outros treinadores'),
    ('duel_100',   'duel',   100,  2000, 'Rei dos Duelos',    'Vença 100 duelos contra outros treinadores'),
    ('tower_10',   'tower',   10,   400, 'Escalador',         'Chegue ao 10º andar da Torre de Batalha'),
    ('tower_30',   'tower',   30,  1500, 'Mestre da Torre',   'Chegue ao 30º andar da Torre de Batalha'),
    ('evolve_1',   'evolve',   1,   100, 'Criador',           'Evolua um Pokémon'),
    ('evolve_25',  'evolve',  25,   800, 'Professor',         'Evolua 25 Pokémon'),
    ('garden_500', 'garden', 500,   500, 'Jardineiro',        'Vença 500 hordas no Jardim'),
    ('mission_30', 'mission', 30,   600, 'Dedicado',          'Complete 30 missões'),
    ('trade_1',    'trade',    1,   200, 'Amigo das Trocas',  'Faça uma troca com outro treinador'),
    ('level_50',   'level',   50,   500, 'Veterano',          'Tenha um Pokémon no nível 50'),
    ('level_100',  'level',  100,  2000, 'Mestre Pokémon',    'Tenha um Pokémon no nível 100')
  ) as x(code, metric, goal, reward, title, label)
$$;

create table if not exists public.pokehub_achievements (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  code text not null, reward int not null default 0, unlocked_at timestamptz not null default now(),
  primary key (profile_id, code)
);
alter table public.pokehub_achievements enable row level security;
drop policy if exists "conquistas visiveis" on public.pokehub_achievements;
create policy "conquistas visiveis" on public.pokehub_achievements for select to anon, authenticated using (true);
revoke all on public.pokehub_achievements from anon, authenticated;
grant select on public.pokehub_achievements to anon, authenticated;

-- uso interno: números do treinador para as conquistas
create or replace function public.pokehub_ach_metrics(p_profile uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare mc jsonb;
begin
  select coalesce(jsonb_object_agg(x.kind, x.n), '{}'::jsonb) into mc from public.pokehub_mission_count x where x.profile_id = p_profile and x.period = 'all';
  return jsonb_build_object(
    'catch', greatest(coalesce((mc->>'catch')::int, 0), (select count(*) from public.pokehub_catches c where c.profile_id = p_profile)),
    'dex', (select count(*) from public.pokehub_dex_caught d where d.profile_id = p_profile),
    'shiny', greatest(coalesce((mc->>'shiny')::int, 0), (select count(*) from public.pokehub_catches c where c.profile_id = p_profile and c.shiny)),
    'badges', (select count(*) from public.pokehub_badges b where b.profile_id = p_profile),
    'league', (select count(*) from public.pokehub_hall h where h.profile_id = p_profile),
    'duel', coalesce((select t.atk_wins from public.pokehub_teams t where t.profile_id = p_profile), 0),
    'tower', coalesce((select t.best from public.pokehub_tower t where t.profile_id = p_profile), 0),
    'evolve', coalesce((mc->>'evolve')::int, 0),
    'garden', greatest(coalesce((mc->>'garden_win')::int, 0), coalesce((select g.total_caught from public.pokehub_garden g where g.profile_id = p_profile), 0)),
    'mission', coalesce((mc->>'mission')::int, 0),
    'trade', coalesce((mc->>'trade')::int, 0),
    'level', coalesce((select max(c.level) from public.pokehub_catches c where c.profile_id = p_profile), 0));
end $$;
revoke all on function public.pokehub_ach_metrics(uuid) from public, anon, authenticated;

-- confere as conquistas (libera e paga as novas) e devolve a lista
drop function if exists public.pokehub_achievements(uuid, text);
create function public.pokehub_achievements(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare m jsonb; r record; v_new jsonb := '[]'::jsonb; v_gain int := 0; v_list jsonb;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_wallet_lock(p_profile);
  m := public.pokehub_ach_metrics(p_profile);
  for r in select * from public.pokehub_ach_defs() loop
    if coalesce((m->>r.metric)::int, 0) >= r.goal then
      insert into public.pokehub_achievements (profile_id, code, reward) values (p_profile, r.code, r.reward) on conflict do nothing;
      if found then v_new := v_new || jsonb_build_object('code', r.code, 'title', r.title, 'reward', r.reward); v_gain := v_gain + r.reward; end if;
    end if;
  end loop;
  perform public.pokehub_coins_add(p_profile, v_gain);
  select coalesce(jsonb_agg(jsonb_build_object('code', d.code, 'title', d.title, 'label', d.label, 'goal', d.goal, 'reward', d.reward,
      'have', least(d.goal, coalesce((m->>d.metric)::int, 0)), 'unlocked', a.code is not null, 'at', a.unlocked_at)), '[]'::jsonb)
    into v_list from public.pokehub_ach_defs() d left join public.pokehub_achievements a on a.profile_id = p_profile and a.code = d.code;
  return jsonb_build_object('list', v_list, 'new', v_new, 'gained', v_gain,
    'title', (select p.title from public.pokehub_profiles p where p.id = p_profile),
    'coins', (select w.coins from public.pokehub_wallet w where w.profile_id = p_profile));
end $$;

-- escolhe o título (código de uma conquista liberada) ou tira (p_code nulo)
drop function if exists public.pokehub_set_title(uuid, text, text);
create function public.pokehub_set_title(p_profile uuid, p_secret text, p_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_t text;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_code is not null then
    select d.title into v_t from public.pokehub_ach_defs() d join public.pokehub_achievements a on a.code = d.code and a.profile_id = p_profile where d.code = p_code;
    if v_t is null then raise exception 'conquista bloqueada' using errcode = 'P0001'; end if;
  end if;
  update public.pokehub_profiles p set title = v_t where p.id = p_profile;
  return v_t;
end $$;

-- ============================================================================ TÍTULO NOS RANKINGS
create or replace view public.pokehub_pvp_board with (security_invoker = true) as
select t.profile_id, p.nickname, p.avatar, t.rating,
       t.atk_wins + t.def_wins as wins, t.atk_losses + t.def_losses as losses,
       t.species, t.shiny, cardinality(t.catches) = 5 as has_team,
       rank() over (order by t.rating desc) as position, p.title
from public.pokehub_teams t join public.pokehub_profiles p on p.id = t.profile_id
where t.atk_wins + t.atk_losses + t.def_wins + t.def_losses > 0;
grant select on public.pokehub_pvp_board to anon, authenticated;

create or replace view public.pokehub_team_board with (security_invoker = true) as
select t.profile_id, p.nickname, p.avatar, t.species, t.shiny, t.atk_wins, t.atk_losses, t.def_wins, t.def_losses, t.rating, t.updated_at, p.title
from public.pokehub_teams t join public.pokehub_profiles p on p.id = t.profile_id
where cardinality(t.catches) = 5;
grant select on public.pokehub_team_board to anon, authenticated;

create or replace view public.pokehub_tower_board with (security_invoker = true) as
select t.profile_id, p.nickname, p.avatar, t.best, t.runs, t.best_at,
       rank() over (order by t.best desc) as position, p.title
from public.pokehub_tower t join public.pokehub_profiles p on p.id = t.profile_id
where t.best > 0;
grant select on public.pokehub_tower_board to anon, authenticated;

revoke all on function public.pokehub_dex_goals(uuid, text) from public;
revoke all on function public.pokehub_dex_goal_claim(uuid, text, text) from public;
revoke all on function public.pokehub_achievements(uuid, text) from public;
revoke all on function public.pokehub_set_title(uuid, text, text) from public;
grant execute on function public.pokehub_dex_goals(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_dex_goal_claim(uuid, text, text) to anon, authenticated;
grant execute on function public.pokehub_achievements(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_set_title(uuid, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
