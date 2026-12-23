-- v98 (2026-12-23): fila de ovos, incubadoras de 3 usos e o ovo misterioso da versão beta (pedido do Gabriel, como no Pokémon GO).
-- Rode depois da 0064. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0065_fila_ovos_desfazer.sql.
--
-- FILA (pokehub_egg_queue): cabem 9 ovos, contando os que estão nas incubadoras. O ovo da beta não ocupa vaga.
--   'dia'   = 1 por dia, na primeira visita depois da meia-noite de Brasília (20 passos)
--   'duelo' = 1 por dia, na primeira vitória em duelo contra amigo (20 passos)
--   'beta'  = 1 por conta, enquanto pokehub_beta_open() for verdadeiro (30 passos): sempre nasce um lendário
-- INCUBADORAS: a do ninho (inc = 0) é de todos, não acaba e puxa sozinha o próximo da fila (o da beta passa na frente).
--   As compradas (pokehub_incubators) têm 3 usos, até 4 por vez, e o jogador escolhe o ovo. O uso conta quando o ovo choca;
--   no terceiro a incubadora some. Cada passo vale para todos os ovos que estão em incubadoras.
-- Preço, usos e limites ficam só em pokehub_egg_rules().
-- O ovo que cada treinador já estava chocando continua com os passos que tinha (pokehub_egg_sync, na primeira visita).
-- pokehub_egg_state, pokehub_egg_step e pokehub_egg_hatch continuam com o formato antigo, para quem está com a página velha aberta:
-- mostram o ovo do ninho numa escala de 20 passos.

alter table public.pokehub_eggs add column if not exists egg_day date;            -- dia do último ovo diário entregue
alter table public.pokehub_eggs add column if not exists duel_day date;           -- dia do último ovo de duelo
alter table public.pokehub_eggs add column if not exists beta_at timestamptz;     -- quando recebeu o ovo da beta

create table if not exists public.pokehub_incubators (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  uses int not null default 3 check (uses between 1 and 3),
  created_at timestamptz not null default now()
);
create index if not exists pokehub_incubators_profile_idx on public.pokehub_incubators (profile_id);
alter table public.pokehub_incubators enable row level security;
revoke all on public.pokehub_incubators from public, anon, authenticated;

create table if not exists public.pokehub_egg_queue (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  kind text not null check (kind in ('dia', 'duelo', 'beta')),
  steps int not null default 0,
  goal int not null default 20,
  inc bigint,                               -- null = esperando na fila, 0 = incubadora do ninho, outro = pokehub_incubators.id
  created_at timestamptz not null default now(),
  check (steps between 0 and goal)
);
create unique index if not exists pokehub_egg_queue_inc_idx on public.pokehub_egg_queue (profile_id, inc) where inc is not null;
create index if not exists pokehub_egg_queue_profile_idx on public.pokehub_egg_queue (profile_id, id);
create unique index if not exists pokehub_egg_queue_beta_idx on public.pokehub_egg_queue (profile_id) where kind = 'beta';
alter table public.pokehub_egg_queue enable row level security;
revoke all on public.pokehub_egg_queue from public, anon, authenticated;

create or replace function public.pokehub_egg_rules()
returns jsonb language sql immutable set search_path = '' as $$
  select '{"price":300,"uses":3,"max_inc":4,"max_eggs":9,"goal":20,"goal_beta":30}'::jsonb $$;
-- quando a versão beta acabar: trocar por false. Quem já recebeu o ovo continua com ele.
create or replace function public.pokehub_beta_open()
returns boolean language sql immutable set search_path = '' as $$ select true $$;
revoke all on function public.pokehub_egg_rules() from public, anon, authenticated;
revoke all on function public.pokehub_beta_open() from public, anon, authenticated;

create or replace function public.pokehub_egg_room(p_profile uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select count(*) < (public.pokehub_egg_rules()->>'max_eggs')::int from public.pokehub_egg_queue q where q.profile_id = p_profile and q.kind <> 'beta' $$;
revoke all on function public.pokehub_egg_room(uuid) from public, anon, authenticated;

-- uso interno: trava o treinador, entrega os ovos que faltam e põe o próximo no ninho
create or replace function public.pokehub_egg_sync(p_profile uuid)
returns public.pokehub_eggs
language plpgsql security definer set search_path = '' as $$
declare e public.pokehub_eggs; v_today date := public.pokehub_br_today(); r jsonb := public.pokehub_egg_rules();
begin
  e := public.pokehub_egg_lock(p_profile);
  if e.egg_day is null then
    -- primeira visita depois da 0065: o ovo de hoje entra no ninho com os passos que já tinha
    if e.hatched_day is null or e.hatched_day < v_today then
      insert into public.pokehub_egg_queue (profile_id, kind, steps, goal, inc)
      values (p_profile, 'dia', least(e.steps, (r->>'goal')::int), (r->>'goal')::int, 0) on conflict do nothing;
    end if;
    e.egg_day := v_today;
  elsif e.egg_day < v_today and public.pokehub_egg_room(p_profile) then
    insert into public.pokehub_egg_queue (profile_id, kind, goal) values (p_profile, 'dia', (r->>'goal')::int);
    e.egg_day := v_today;
  end if;
  if e.beta_at is null and public.pokehub_beta_open() then
    insert into public.pokehub_egg_queue (profile_id, kind, goal) values (p_profile, 'beta', (r->>'goal_beta')::int) on conflict do nothing;
    e.beta_at := now();
  end if;
  update public.pokehub_eggs x set egg_day = e.egg_day, beta_at = e.beta_at
  where x.profile_id = p_profile and (x.egg_day is distinct from e.egg_day or x.beta_at is distinct from e.beta_at);
  if not exists (select 1 from public.pokehub_egg_queue q where q.profile_id = p_profile and q.inc = 0) then
    update public.pokehub_egg_queue q set inc = 0 where q.id = (
      select w.id from public.pokehub_egg_queue w where w.profile_id = p_profile and w.inc is null order by (w.kind = 'beta') desc, w.id limit 1);
  end if;
  return e;
end $$;
revoke all on function public.pokehub_egg_sync(uuid) from public, anon, authenticated;

-- uso interno: passos do ovo do ninho na escala antiga (0 a 20); null = ninho vazio
create or replace function public.pokehub_egg_nest(p_profile uuid)
returns int language sql stable security definer set search_path = '' as $$
  select q.steps * 20 / q.goal from public.pokehub_egg_queue q where q.profile_id = p_profile and q.inc = 0 $$;
revoke all on function public.pokehub_egg_nest(uuid) from public, anon, authenticated;

-- uso interno (também do gatilho das bolas, 0011): soma passos a todos os ovos que estão em incubadoras
create or replace function public.pokehub_egg_add(p_profile uuid, p_steps int)
returns int
language plpgsql security definer set search_path = '' as $$
begin
  perform public.pokehub_egg_sync(p_profile);
  update public.pokehub_egg_queue q set steps = least(q.goal, q.steps + greatest(0, p_steps))
  where q.profile_id = p_profile and q.inc is not null and q.steps < q.goal;
  return coalesce(public.pokehub_egg_nest(p_profile), 0);
end $$;
revoke all on function public.pokehub_egg_add(uuid, int) from public, anon, authenticated;

create or replace function public.pokehub_eggs_json(p_profile uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'eggs', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'kind', q.kind, 'steps', q.steps, 'goal', q.goal, 'inc', q.inc)
             order by (q.kind = 'beta') desc, q.id), '[]'::jsonb) from public.pokehub_egg_queue q where q.profile_id = p_profile),
    'incs', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'uses', i.uses) order by i.id), '[]'::jsonb)
             from public.pokehub_incubators i where i.profile_id = p_profile),
    'hatched', e.hatched, 'last_species', e.last_species, 'last_shiny', e.last_shiny,
    'day_waits', e.egg_day < public.pokehub_br_today(),
    'duel_done', coalesce(e.duel_day >= public.pokehub_br_today(), false),
    'rules', public.pokehub_egg_rules(), 'next_at', public.pokehub_br_next(), 'server_now', now())
  from public.pokehub_eggs e where e.profile_id = p_profile $$;
revoke all on function public.pokehub_eggs_json(uuid) from public, anon, authenticated;

create or replace function public.pokehub_eggs_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_egg_sync(p_profile);
  return public.pokehub_eggs_json(p_profile);
end $$;

-- põe um ovo da fila numa incubadora comprada. Erros: 'ovo invalido', 'incubadora invalida', 'incubadora ocupada'
create or replace function public.pokehub_egg_incubate(p_profile uuid, p_secret text, p_egg bigint, p_inc bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_egg_sync(p_profile);
  if not exists (select 1 from public.pokehub_egg_queue q where q.id = p_egg and q.profile_id = p_profile and q.inc is null) then
    raise exception 'ovo invalido' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.pokehub_incubators i where i.id = p_inc and i.profile_id = p_profile) then
    raise exception 'incubadora invalida' using errcode = 'P0001'; end if;
  if exists (select 1 from public.pokehub_egg_queue q where q.profile_id = p_profile and q.inc = p_inc) then
    raise exception 'incubadora ocupada' using errcode = 'P0001'; end if;
  update public.pokehub_egg_queue q set inc = p_inc where q.id = p_egg;
  return public.pokehub_eggs_json(p_profile);
end $$;

-- choca um ovo pronto. Erros: 'ovo invalido', 'ovo ainda nao esta pronto'
create or replace function public.pokehub_egg_open(p_profile uuid, p_secret text, p_egg bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare q public.pokehub_egg_queue; v_pick double precision := random(); v_sp int; v_sh boolean; v_id bigint; v_new boolean; v_uses int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_egg_sync(p_profile);
  select * into q from public.pokehub_egg_queue x where x.id = p_egg and x.profile_id = p_profile and x.inc is not null;
  if not found then raise exception 'ovo invalido' using errcode = 'P0001'; end if;
  if q.steps < q.goal then raise exception 'ovo ainda nao esta pronto' using errcode = 'P0001', hint = q.steps::text; end if;

  if q.kind = 'beta' then
    -- lendário garantido, todos com a mesma chance (míticos ficam de fora)
    select s.id into v_sp from public.pokehub_species s where s.legendary and not s.mythical order by random() limit 1;
  else
    -- mesmo peso da Captura (taxa de captura + 15), sem lendários nem míticos
    select s.id into v_sp from (
      select x.id, sum(x.capture_rate + 15) over (order by x.id) as cum, sum(x.capture_rate + 15) over () as tot
      from public.pokehub_species x where not x.legendary and not x.mythical) s
    where s.cum >= v_pick * s.tot order by s.cum limit 1;
  end if;
  v_sh := random() < 1.0 / 128;
  v_new := not exists (select 1 from public.pokehub_catches c where c.profile_id = p_profile and c.species = v_sp);
  insert into public.pokehub_catches (profile_id, species, shiny, origin)
  values (p_profile, v_sp, v_sh, case when q.kind = 'beta' then 'beta' else 'ovo' end) returning id into v_id;

  delete from public.pokehub_egg_queue x where x.id = q.id;
  if q.inc > 0 then
    select i.uses - 1 into v_uses from public.pokehub_incubators i where i.id = q.inc;
    if v_uses > 0 then update public.pokehub_incubators i set uses = v_uses where i.id = q.inc;
    else delete from public.pokehub_incubators i where i.id = q.inc; end if;
  end if;
  update public.pokehub_eggs x set hatched_day = public.pokehub_br_today(), hatched = x.hatched + 1,
    last_species = v_sp, last_shiny = v_sh, last_catch = v_id, updated_at = now() where x.profile_id = p_profile;
  perform public.pokehub_egg_sync(p_profile);
  return jsonb_build_object('species', v_sp, 'shiny', v_sh, 'catch_id', v_id, 'is_new', v_new, 'kind', q.kind, 'uses', v_uses,
    'state', public.pokehub_eggs_json(p_profile));
end $$;

-- compra uma incubadora. p_have = quantas o jogador vê agora: dois toques seguidos não compram duas.
-- Erros: 'quantidade mudou', 'limite de incubadoras', 'moedas insuficientes'
create or replace function public.pokehub_incubator_buy(p_profile uuid, p_secret text, p_have int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb := public.pokehub_egg_rules(); w public.pokehub_wallet; v_have int; v_cost int := (r->>'price')::int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_egg_sync(p_profile);
  select count(*) into v_have from public.pokehub_incubators i where i.profile_id = p_profile;
  if p_have is distinct from v_have then raise exception 'quantidade mudou' using errcode = 'P0001'; end if;
  if v_have >= (r->>'max_inc')::int then raise exception 'limite de incubadoras' using errcode = 'P0001'; end if;
  w := public.pokehub_wallet_lock(p_profile);
  if w.coins < v_cost then raise exception 'moedas insuficientes' using errcode = 'P0001', hint = w.coins::text; end if;
  update public.pokehub_wallet x set coins = x.coins - v_cost, spent = x.spent + v_cost, updated_at = now()
  where x.profile_id = p_profile returning x.coins into w.coins;
  insert into public.pokehub_incubators (profile_id, uses) values (p_profile, (r->>'uses')::int);
  return jsonb_build_object('coins', w.coins, 'state', public.pokehub_eggs_json(p_profile));
end $$;

-- a primeira vitória do dia num duelo contra amigo põe um ovo na fila (com a fila cheia, a próxima vitória do dia vale)
create or replace function public.pokehub_egg_on_duel()
returns trigger language plpgsql security definer set search_path = '' as $$
declare e public.pokehub_eggs;
begin
  e := public.pokehub_egg_sync(new.challenger);
  if (e.duel_day is null or e.duel_day < public.pokehub_br_today()) and public.pokehub_egg_room(new.challenger) then
    insert into public.pokehub_egg_queue (profile_id, kind, goal) values (new.challenger, 'duelo', (public.pokehub_egg_rules()->>'goal')::int);
    update public.pokehub_eggs x set duel_day = public.pokehub_br_today() where x.profile_id = new.challenger;
    perform public.pokehub_egg_sync(new.challenger);
  end if;
  return null;
end $$;
revoke all on function public.pokehub_egg_on_duel() from public, anon, authenticated;
drop trigger if exists pokehub_egg_on_duel on public.pokehub_duels;
create trigger pokehub_egg_on_duel after update on public.pokehub_duels
  for each row when (new.result = 'vitoria' and old.result is distinct from new.result) execute function public.pokehub_egg_on_duel();

-- ======================================================================== funções de sempre, agora sobre a fila
create or replace function public.pokehub_egg_state(p_profile uuid, p_secret text)
returns table (steps int, goal int, hatched_today boolean, next_at timestamptz, hatched int,
               last_species int, last_shiny boolean, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
declare e public.pokehub_eggs; v int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  e := public.pokehub_egg_sync(p_profile); v := public.pokehub_egg_nest(p_profile);
  return query select coalesce(v, 0), 20, v is null, public.pokehub_br_next(), e.hatched, e.last_species, e.last_shiny, now();
end $$;

-- gained = passos que cada ovo em incubadora ganhou (0 = espera entre partidas, limite do dia ou nenhum ovo precisando)
create or replace function public.pokehub_egg_step(p_profile uuid, p_secret text, p_source text)
returns table (steps int, gained int, hatched_today boolean)
language plpgsql security definer set search_path = '' as $$
declare e public.pokehub_eggs; v_gain int := 0; v int; v_today date := public.pokehub_br_today();
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_source not in ('battle', 'quiz', 'walk') then raise exception 'origem invalida' using errcode = '22023'; end if;
  e := public.pokehub_egg_sync(p_profile);
  if exists (select 1 from public.pokehub_egg_queue q where q.profile_id = p_profile and q.inc is not null and q.steps < q.goal) then
    if p_source = 'battle' and (e.battle_at is null or now() - e.battle_at >= interval '30 seconds') then
      update public.pokehub_eggs x set battle_at = now() where x.profile_id = p_profile; v_gain := 5;
    elsif p_source = 'quiz' and (e.quiz_at is null or now() - e.quiz_at >= interval '1.5 seconds') then
      update public.pokehub_eggs x set quiz_at = now() where x.profile_id = p_profile; v_gain := 1;
    elsif p_source = 'walk' and (e.walk_at is null or now() - e.walk_at >= interval '5 seconds')
          and (e.walk_day is distinct from v_today or e.walk_n < 10) then
      update public.pokehub_eggs x
        set walk_at = now(), walk_n = case when x.walk_day is distinct from v_today then 1 else x.walk_n + 1 end, walk_day = v_today
      where x.profile_id = p_profile; v_gain := 1;
    end if;
    if v_gain > 0 then perform public.pokehub_egg_add(p_profile, v_gain); end if;
  end if;
  v := public.pokehub_egg_nest(p_profile);
  return query select coalesce(v, 0), v_gain, v is null;
end $$;

create or replace function public.pokehub_egg_hatch(p_profile uuid, p_secret text)
returns table (species int, shiny boolean, catch_id bigint, is_new boolean, hatched int, next_at timestamptz, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
declare v_egg bigint; j jsonb;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_egg_sync(p_profile);
  select q.id into v_egg from public.pokehub_egg_queue q where q.profile_id = p_profile and q.inc = 0;
  if v_egg is null then raise exception 'ovo de hoje ja chocou' using errcode = 'P0001'; end if;
  j := public.pokehub_egg_open(p_profile, p_secret, v_egg);
  return query select (j->>'species')::int, (j->>'shiny')::boolean, (j->>'catch_id')::bigint, (j->>'is_new')::boolean,
    (j->'state'->>'hatched')::int, public.pokehub_br_next(), now();
end $$;

revoke all on function public.pokehub_eggs_state(uuid, text) from public;
revoke all on function public.pokehub_egg_incubate(uuid, text, bigint, bigint) from public;
revoke all on function public.pokehub_egg_open(uuid, text, bigint) from public;
revoke all on function public.pokehub_incubator_buy(uuid, text, int) from public;
grant execute on function public.pokehub_eggs_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_egg_incubate(uuid, text, bigint, bigint) to anon, authenticated;
grant execute on function public.pokehub_egg_open(uuid, text, bigint) to anon, authenticated;
grant execute on function public.pokehub_incubator_buy(uuid, text, int) to anon, authenticated;

notify pgrst, 'reload schema';
