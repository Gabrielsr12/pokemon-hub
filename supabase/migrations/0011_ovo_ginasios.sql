-- POKE HUB: Ovo diário e Ginásios (modo da Batalha de cartas)
-- Rode no SQL Editor depois do 0010. Pode ser rodado de novo sem problema.
--
-- OVO DIÁRIO
--   * Todo dia (meia-noite de Brasília) o treinador ganha um ovo. Ele choca com 20 passos:
--       - Captura: 1 passo por bola lançada (Pokémon ou item na moita). Contado aqui no banco,
--         por um gatilho na tabela das bolas, sem precisar de nada do navegador.
--       - Batalha de cartas (partida livre ou ginásio): 5 passos por partida terminada,
--         no máximo uma a cada 30 s.
--       - Quem é esse Pokémon?: 1 passo por acerto, no máximo um a cada 1,5 s.
--   * Com 20 passos o ovo está pronto. Ao chocar, o banco sorteia o Pokémon (comuns aparecem mais;
--     lendários e míticos nunca saem de ovo), 1 chance em 128 de ser brilhante, e ele vai para o PC.
--     Ele paga PokéMoedas como uma captura (gatilho do 0006) e conta no ranking da Captura (0009).
--   * Um ovo por dia: depois de chocar, o próximo só chega à meia-noite. Passos que sobram
--     de um ovo que ainda não chocou continuam valendo no dia seguinte.
--
-- GINÁSIOS
--   * 8 ginásios em sequência, um tipo cada: Pedra, Água, Elétrico, Planta, Veneno, Psíquico, Fogo, Terra.
--   * Só dá para desafiar o próximo ginásio depois de vencer o anterior (revanche nos vencidos é livre).
--   * A partida é aberta aqui (pokehub_gym_start) e precisa durar pelo menos 20 s.
--   * Primeira vitória em cada ginásio: a insígnia (pokehub_badges) e 100 + 50 x número do ginásio
--     em PokéMoedas (150 no 1º ... 500 no 8º). Revanche não paga.
--   * O Ranking ganha a aba "Ginásios" (jogo 'gym' em pokehub_scores = número de insígnias).

-- ===================================================================================== OVO
create table if not exists public.pokehub_eggs (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  steps int not null default 0 check (steps between 0 and 20),
  hatched_day date,                         -- dia (Brasília) em que o último ovo chocou
  hatched int not null default 0,           -- total de ovos chocados
  last_species int,
  last_shiny boolean,
  last_catch bigint,
  quiz_at timestamptz,
  battle_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_eggs enable row level security;
revoke all on public.pokehub_eggs from anon, authenticated;

-- uso interno: cria a linha se faltar e trava
create or replace function public.pokehub_egg_lock(p_profile uuid)
returns public.pokehub_eggs
language plpgsql security definer set search_path = '' as $$
declare e public.pokehub_eggs;
begin
  insert into public.pokehub_eggs (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into e from public.pokehub_eggs where profile_id = p_profile for update;
  return e;
end $$;
revoke all on function public.pokehub_egg_lock(uuid) from public, anon, authenticated;

-- uso interno: dia de hoje em Brasília e a próxima meia-noite
create or replace function public.pokehub_br_today()
returns date language sql stable set search_path = '' as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;
create or replace function public.pokehub_br_next()
returns timestamptz language sql stable set search_path = '' as $$
  select ((now() at time zone 'America/Sao_Paulo')::date + 1)::timestamp at time zone 'America/Sao_Paulo' $$;

-- uso interno: soma passos ao ovo de hoje (nada acontece se o ovo de hoje já chocou)
create or replace function public.pokehub_egg_add(p_profile uuid, p_steps int)
returns int
language plpgsql security definer set search_path = '' as $$
declare e public.pokehub_eggs;
begin
  e := public.pokehub_egg_lock(p_profile);
  if e.hatched_day is not null and e.hatched_day >= public.pokehub_br_today() then return 0; end if;
  update public.pokehub_eggs x set steps = least(20, x.steps + greatest(0, p_steps)), updated_at = now()
  where x.profile_id = p_profile returning x.steps into e.steps;
  return e.steps;
end $$;
revoke all on function public.pokehub_egg_add(uuid, int) from public, anon, authenticated;

-- Captura: cada lançamento (o contador throws sobe) é um passo
create or replace function public.pokehub_egg_on_throw()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.pokehub_egg_add(new.profile_id, new.throws - old.throws);
  return null;
end $$;
revoke all on function public.pokehub_egg_on_throw() from public, anon, authenticated;
drop trigger if exists pokehub_egg_on_throw on public.pokehub_balls;
create trigger pokehub_egg_on_throw after update of throws on public.pokehub_balls
  for each row when (new.throws > old.throws) execute function public.pokehub_egg_on_throw();

-- estado do ovo
drop function if exists public.pokehub_egg_state(uuid, text);
create function public.pokehub_egg_state(p_profile uuid, p_secret text)
returns table (steps int, goal int, hatched_today boolean, next_at timestamptz, hatched int,
               last_species int, last_shiny boolean, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
declare e public.pokehub_eggs; v_done boolean;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  e := public.pokehub_egg_lock(p_profile);
  v_done := e.hatched_day is not null and e.hatched_day >= public.pokehub_br_today();
  return query select e.steps, 20, v_done, public.pokehub_br_next(), e.hatched, e.last_species, e.last_shiny, now();
end $$;

-- passos por jogar: p_source = 'battle' (partida terminada, +5) ou 'quiz' (acerto, +1)
-- gained = 0 quando não conta (cooldown ou ovo de hoje já chocado)
drop function if exists public.pokehub_egg_step(uuid, text, text);
create function public.pokehub_egg_step(p_profile uuid, p_secret text, p_source text)
returns table (steps int, gained int, hatched_today boolean)
language plpgsql security definer set search_path = '' as $$
declare e public.pokehub_eggs; v_gain int := 0; v_done boolean; v_before int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_source not in ('battle', 'quiz') then raise exception 'origem invalida' using errcode = '22023'; end if;
  e := public.pokehub_egg_lock(p_profile);
  v_done := e.hatched_day is not null and e.hatched_day >= public.pokehub_br_today();
  v_before := e.steps;
  if not v_done then
    if p_source = 'battle' and (e.battle_at is null or now() - e.battle_at >= interval '30 seconds') then
      update public.pokehub_eggs x set battle_at = now() where x.profile_id = p_profile;
      e.steps := public.pokehub_egg_add(p_profile, 5);
    elsif p_source = 'quiz' and (e.quiz_at is null or now() - e.quiz_at >= interval '1.5 seconds') then
      update public.pokehub_eggs x set quiz_at = now() where x.profile_id = p_profile;
      e.steps := public.pokehub_egg_add(p_profile, 1);
    end if;
    v_gain := e.steps - v_before;
  end if;
  return query select e.steps, v_gain, v_done;
end $$;

-- chocar o ovo pronto: sorteia o Pokémon e manda para o PC
drop function if exists public.pokehub_egg_hatch(uuid, text);
create function public.pokehub_egg_hatch(p_profile uuid, p_secret text)
returns table (species int, shiny boolean, catch_id bigint, is_new boolean, hatched int, next_at timestamptz, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
declare e public.pokehub_eggs; v_pick double precision := random(); v_sp int; v_sh boolean; v_id bigint; v_new boolean;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  e := public.pokehub_egg_lock(p_profile);
  if e.hatched_day is not null and e.hatched_day >= public.pokehub_br_today() then
    raise exception 'ovo de hoje ja chocou' using errcode = 'P0001';
  end if;
  if e.steps < 20 then raise exception 'ovo ainda nao esta pronto' using errcode = 'P0001', hint = e.steps::text; end if;

  -- mesmo peso da Captura (taxa de captura + 15), sem lendários nem míticos
  select s.id into v_sp from (
    select x.id, sum(x.capture_rate + 15) over (order by x.id) as cum, sum(x.capture_rate + 15) over () as tot
    from public.pokehub_species x where not x.legendary and not x.mythical) s
  where s.cum >= v_pick * s.tot order by s.cum limit 1;
  v_sh := random() < 1.0 / 128;
  v_new := not exists (select 1 from public.pokehub_catches c where c.profile_id = p_profile and c.species = v_sp);
  insert into public.pokehub_catches (profile_id, species, shiny) values (p_profile, v_sp, v_sh) returning id into v_id;

  update public.pokehub_eggs x set steps = 0, hatched_day = public.pokehub_br_today(), hatched = x.hatched + 1,
    last_species = v_sp, last_shiny = v_sh, last_catch = v_id, updated_at = now()
  where x.profile_id = p_profile returning x.hatched into e.hatched;
  return query select v_sp, v_sh, v_id, v_new, e.hatched, public.pokehub_br_next(), now();
end $$;

-- ================================================================================ GINÁSIOS
create table if not exists public.pokehub_badges (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  gym int not null check (gym between 1 and 8),
  won_at timestamptz not null default now(),
  primary key (profile_id, gym)
);
alter table public.pokehub_badges enable row level security;
drop policy if exists "insignias visiveis" on public.pokehub_badges;
create policy "insignias visiveis" on public.pokehub_badges for select to anon, authenticated using (true);
revoke all on public.pokehub_badges from anon, authenticated;
grant select on public.pokehub_badges to anon, authenticated;   -- todo mundo vê as insígnias; ninguém escreve direto

create table if not exists public.pokehub_gym_run (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  gym int not null check (gym between 1 and 8),
  started_at timestamptz not null default now()
);
alter table public.pokehub_gym_run enable row level security;
revoke all on public.pokehub_gym_run from anon, authenticated;

-- ranking ganha o jogo 'gym' (número de insígnias)
alter table public.pokehub_scores drop constraint if exists pokehub_scores_game_check;
alter table public.pokehub_scores add constraint pokehub_scores_game_check check (game in ('quiz', 'battle', 'dex', 'safari', 'gym'));

-- abre a partida de ginásio (só o próximo ginásio ou um já vencido)
drop function if exists public.pokehub_gym_start(uuid, text, int);
create function public.pokehub_gym_start(p_profile uuid, p_secret text, p_gym int)
returns int
language plpgsql security definer set search_path = '' as $$
declare v_badges int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_gym is null or p_gym < 1 or p_gym > 8 then raise exception 'ginasio invalido' using errcode = '22023'; end if;
  select count(*) into v_badges from public.pokehub_badges b where b.profile_id = p_profile;
  if p_gym > v_badges + 1 then raise exception 'ginasio bloqueado' using errcode = 'P0001', hint = v_badges::text; end if;
  insert into public.pokehub_gym_run as r (profile_id, gym, started_at) values (p_profile, p_gym, now())
  on conflict (profile_id) do update set gym = excluded.gym, started_at = excluded.started_at;
  return v_badges;
end $$;

-- vitória no ginásio: dá a insígnia (na primeira vez) e as PokéMoedas
-- reason: null (valeu), 'sem_partida', 'rapido', 'revanche'
drop function if exists public.pokehub_gym_win(uuid, text, int);
create function public.pokehub_gym_win(p_profile uuid, p_secret text, p_gym int)
returns table (badges int, new_badge boolean, gained int, coins int, reason text)
language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_gym_run; w public.pokehub_wallet; v_new boolean := false; v_gain int := 0; v_why text := null; v_cnt int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into r from public.pokehub_gym_run x where x.profile_id = p_profile for update;
  if not found or r.gym is distinct from p_gym or now() - r.started_at > interval '3 hours' then v_why := 'sem_partida';
  elsif now() - r.started_at < interval '20 seconds' then v_why := 'rapido';
  end if;
  if v_why is distinct from 'sem_partida' then delete from public.pokehub_gym_run x where x.profile_id = p_profile; end if;

  if v_why is null then
    insert into public.pokehub_badges (profile_id, gym) values (p_profile, p_gym) on conflict do nothing;
    v_new := found;
    if v_new then
      v_gain := 100 + 50 * p_gym;
      perform public.pokehub_wallet_lock(p_profile);
      update public.pokehub_wallet x set coins = x.coins + v_gain, earned = x.earned + v_gain, updated_at = now()
      where x.profile_id = p_profile;
    else v_why := 'revanche';
    end if;
  end if;

  select count(*) into v_cnt from public.pokehub_badges b where b.profile_id = p_profile;
  if v_new then
    insert into public.pokehub_scores as sc (profile_id, game, best, plays, updated_at)
    values (p_profile, 'gym', v_cnt, 1, now())
    on conflict (profile_id, game) do update set best = excluded.best, plays = sc.plays + 1, updated_at = now();
  end if;
  w := public.pokehub_wallet_lock(p_profile);
  return query select v_cnt, v_new, v_gain, w.coins, v_why;
end $$;

revoke all on function public.pokehub_egg_state(uuid, text) from public;
revoke all on function public.pokehub_egg_step(uuid, text, text) from public;
revoke all on function public.pokehub_egg_hatch(uuid, text) from public;
revoke all on function public.pokehub_gym_start(uuid, text, int) from public;
revoke all on function public.pokehub_gym_win(uuid, text, int) from public;
grant execute on function public.pokehub_egg_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_egg_step(uuid, text, text) to anon, authenticated;
grant execute on function public.pokehub_egg_hatch(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_gym_start(uuid, text, int) to anon, authenticated;
grant execute on function public.pokehub_gym_win(uuid, text, int) to anon, authenticated;

notify pgrst, 'reload schema';
