-- v65 (2026-12-20): Laço Amigo (#laco). Minijogo de desenhar voltas em volta de um Pokémon selvagem até ele virar seu amigo.
-- Rode depois da 0044. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0045_ranger_desfazer.sql.
--
-- Até 3 saídas por dia (meia-noite de Brasília; a saída conta quando começa). O jogador escolhe a trilha:
--   1 Trilha do Bosque     nível 12, 4 voltas,  60 PokéMoedas
--   2 Beira do Rio         nível 22, 6 voltas, 100 PokéMoedas
--   3 Encosta da Montanha  nível 32, 8 voltas, 160 PokéMoedas
-- O servidor sorteia o Pokémon (1 em 64 brilhante) e guarda a saída por 5 minutos. No fim o site manda se deu certo e
-- quantas voltas fechou. Valeu se durou pelo menos 2 s por volta pedida (no mínimo 10 s): o amigo vai para o PC no
-- nível da trilha e paga as PokéMoedas. Se o laço acabou antes, paga 5 PokéMoedas por volta fechada.

create table if not exists public.pokehub_ranger (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  runs_today int not null default 0,
  started_at timestamptz,
  tier int,
  species int,
  shiny boolean,
  friends int not null default 0,
  total_runs int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_ranger enable row level security;
revoke all on public.pokehub_ranger from anon, authenticated;

create or replace function public.pokehub_ranger_lock(p_profile uuid)
returns public.pokehub_ranger language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_ranger; v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.pokehub_ranger (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into r from public.pokehub_ranger x where x.profile_id = p_profile for update;
  if r.day <> v_day then
    update public.pokehub_ranger x set day = v_day, runs_today = 0 where x.profile_id = p_profile returning * into r;
  end if;
  return r;
end $$;
revoke all on function public.pokehub_ranger_lock(uuid) from public, anon, authenticated;

create or replace function public.pokehub_ranger_json(r public.pokehub_ranger)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('runs_today', r.runs_today, 'day_limit', 3, 'friends', r.friends, 'total_runs', r.total_runs, 'next_reset', public.pokehub_br_next());
$$;
revoke all on function public.pokehub_ranger_json(public.pokehub_ranger) from public, anon, authenticated;

-- trilha -> nível, voltas pedidas e PokéMoedas
create or replace function public.pokehub_ranger_tier(p_tier int)
returns jsonb language sql immutable set search_path = '' as $$
  select case p_tier when 1 then '{"level":12,"loops":4,"coins":60}'::jsonb
                     when 2 then '{"level":22,"loops":6,"coins":100}'::jsonb
                     when 3 then '{"level":32,"loops":8,"coins":160}'::jsonb end;
$$;
revoke all on function public.pokehub_ranger_tier(int) from public, anon, authenticated;

create or replace function public.pokehub_ranger_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_ranger_json(public.pokehub_ranger_lock(p_profile));
end $$;

create or replace function public.pokehub_ranger_start(p_profile uuid, p_secret text, p_tier int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_ranger; v_t jsonb := public.pokehub_ranger_tier(p_tier); v_pool int[]; v_sp int; v_sh boolean := random() < 1.0 / 64;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if v_t is null then raise exception 'trilha invalida' using errcode = '22023'; end if;
  r := public.pokehub_ranger_lock(p_profile);
  if r.runs_today >= 3 then raise exception 'limite do dia' using errcode = 'P0001'; end if;
  v_pool := case p_tier
    when 1 then array[10,16,19,43,69,161,165,187,263,265,396,399,504,506]
    when 2 then array[25,37,58,60,77,102,133,179,194,216,280,300,403,417,427,570]
    else array[123,127,128,147,214,227,246,287,333,359,371,443,447,610,633] end;
  v_sp := v_pool[1 + floor(random() * array_length(v_pool, 1))::int];
  update public.pokehub_ranger x set started_at = now(), tier = p_tier, species = v_sp, shiny = v_sh,
    runs_today = x.runs_today + 1, total_runs = x.total_runs + 1, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  return public.pokehub_ranger_json(r) || v_t || jsonb_build_object('tier', p_tier, 'species', v_sp, 'shiny', v_sh);
end $$;

-- reason: null (valeu), 'sem_saida', 'rapido'
create or replace function public.pokehub_ranger_end(p_profile uuid, p_secret text, p_ok boolean, p_loops int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_ranger; v_t jsonb; v_need int; v_loops int := greatest(0, least(coalesce(p_loops, 0), 20));
  v_ok boolean; v_coins int; v_id bigint; v_g jsonb; v_wallet int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_ranger_lock(p_profile);
  if r.started_at is null or r.species is null or now() - r.started_at > interval '5 minutes' then
    return public.pokehub_ranger_json(r) || jsonb_build_object('reason', 'sem_saida', 'ok', false, 'coins_gained', 0);
  end if;
  v_t := public.pokehub_ranger_tier(r.tier); v_need := (v_t->>'loops')::int;
  v_ok := coalesce(p_ok, false) and v_loops >= v_need;
  if not v_ok then v_loops := least(v_loops, v_need - 1); end if;
  if now() - r.started_at < make_interval(secs => greatest(10, 2 * (case when v_ok then v_need else v_loops end))) then
    update public.pokehub_ranger x set started_at = null, species = null where x.profile_id = p_profile returning * into r;
    return public.pokehub_ranger_json(r) || jsonb_build_object('reason', 'rapido', 'ok', false, 'coins_gained', 0);
  end if;
  v_coins := case when v_ok then (v_t->>'coins')::int else 5 * v_loops end;
  if v_ok then
    insert into public.pokehub_catches (profile_id, species, shiny, level, origin)
    values (p_profile, r.species, r.shiny, (v_t->>'level')::int, 'laco') returning id into v_id;
  end if;
  if v_coins > 0 then v_g := public.pokehub_give(p_profile, 'coins', v_coins); end if;
  update public.pokehub_ranger x set started_at = null, friends = x.friends + v_ok::int, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  select w.coins into v_wallet from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_ranger_json(r) || jsonb_build_object('reason', null, 'ok', v_ok, 'species', r.species, 'shiny', r.shiny,
    'level', (v_t->>'level')::int, 'catch_id', v_id, 'loops', v_loops, 'coins_gained', v_coins, 'coins', v_wallet);
end $$;

revoke all on function public.pokehub_ranger_state(uuid, text) from public;
revoke all on function public.pokehub_ranger_start(uuid, text, int) from public;
revoke all on function public.pokehub_ranger_end(uuid, text, boolean, int) from public;
grant execute on function public.pokehub_ranger_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_ranger_start(uuid, text, int) to anon, authenticated;
grant execute on function public.pokehub_ranger_end(uuid, text, boolean, int) to anon, authenticated;

notify pgrst, 'reload schema';
