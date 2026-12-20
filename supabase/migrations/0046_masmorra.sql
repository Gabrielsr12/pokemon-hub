-- v66 (2026-12-20): Masmorra Misteriosa (#masmorra). Minijogo por turnos com regras próprias: um Pokémon do PC explora
-- 5 andares gerados ao acaso, com fome, frutas, maçãs e Pokémon selvagens. Rode depois da 0045. Pode rodar de novo sem problema.
-- Para desfazer: supabase/desfazer/0046_masmorra_desfazer.sql.
--
-- Até 2 expedições por dia (meia-noite de Brasília; conta quando começa). O servidor sorteia a semente dos andares e guarda
-- qual Pokémon do PC entrou. A expedição vale por 40 minutos e precisa de pelo menos 15 s por andar alcançado.
-- No fim o site manda o andar alcançado (1 a 5), as PokéMoedas juntadas (no máximo 45 por andar) e se achou o tesouro:
--   tesouro (passou do 5º andar) -> as moedas juntadas + 150, 2 Ultra Balls e +1 nível para o explorador (até 100);
--   desmaiou ou desistiu         -> metade das moedas juntadas.

create table if not exists public.pokehub_dungeon (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  runs_today int not null default 0,
  started_at timestamptz,
  seed int,
  catch_id bigint,
  best_floor int not null default 0,
  clears int not null default 0,
  total_runs int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_dungeon enable row level security;
revoke all on public.pokehub_dungeon from anon, authenticated;

create or replace function public.pokehub_dungeon_lock(p_profile uuid)
returns public.pokehub_dungeon language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_dungeon; v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.pokehub_dungeon (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into r from public.pokehub_dungeon x where x.profile_id = p_profile for update;
  if r.day <> v_day then
    update public.pokehub_dungeon x set day = v_day, runs_today = 0 where x.profile_id = p_profile returning * into r;
  end if;
  return r;
end $$;
revoke all on function public.pokehub_dungeon_lock(uuid) from public, anon, authenticated;

create or replace function public.pokehub_dungeon_json(r public.pokehub_dungeon)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('runs_today', r.runs_today, 'day_limit', 2, 'best_floor', r.best_floor, 'clears', r.clears,
    'total_runs', r.total_runs, 'next_reset', public.pokehub_br_next());
$$;
revoke all on function public.pokehub_dungeon_json(public.pokehub_dungeon) from public, anon, authenticated;

create or replace function public.pokehub_dungeon_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_dungeon_json(public.pokehub_dungeon_lock(p_profile));
end $$;

create or replace function public.pokehub_dungeon_start(p_profile uuid, p_secret text, p_catch bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_dungeon; c record; v_seed int := floor(random() * 2000000000)::int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select k.id, k.species, k.level, k.shiny into c from public.pokehub_catches k where k.id = p_catch and k.profile_id = p_profile;
  if c.id is null then raise exception 'pokemon invalido' using errcode = '22023'; end if;
  r := public.pokehub_dungeon_lock(p_profile);
  if r.runs_today >= 2 then raise exception 'limite do dia' using errcode = 'P0001'; end if;
  update public.pokehub_dungeon x set started_at = now(), seed = v_seed, catch_id = c.id,
    runs_today = x.runs_today + 1, total_runs = x.total_runs + 1, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  return public.pokehub_dungeon_json(r) || jsonb_build_object('seed', v_seed, 'catch_id', c.id, 'species', c.species, 'level', coalesce(c.level, 5), 'shiny', c.shiny);
end $$;

-- reason: null (valeu), 'sem_expedicao', 'rapido'
create or replace function public.pokehub_dungeon_end(p_profile uuid, p_secret text, p_floor int, p_coins int, p_clear boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_dungeon; v_floor int := greatest(1, least(coalesce(p_floor, 1), 5)); v_clear boolean := coalesce(p_clear, false) and coalesce(p_floor, 0) >= 5;
  v_found int; v_coins int; v_lv int; v_g jsonb; v_wallet int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_dungeon_lock(p_profile);
  if r.started_at is null or now() - r.started_at > interval '40 minutes' then
    return public.pokehub_dungeon_json(r) || jsonb_build_object('reason', 'sem_expedicao', 'clear', false, 'coins_gained', 0);
  end if;
  if now() - r.started_at < make_interval(secs => 15 * v_floor) then
    update public.pokehub_dungeon x set started_at = null where x.profile_id = p_profile returning * into r;
    return public.pokehub_dungeon_json(r) || jsonb_build_object('reason', 'rapido', 'clear', false, 'coins_gained', 0);
  end if;
  v_found := greatest(0, least(coalesce(p_coins, 0), 45 * v_floor));
  v_coins := case when v_clear then v_found + 150 else v_found / 2 end;
  if v_coins > 0 then v_g := public.pokehub_give(p_profile, 'coins', v_coins); end if;
  if v_clear then
    v_g := public.pokehub_give(p_profile, 'ultra', 2);
    update public.pokehub_catches k set level = least(100, coalesce(k.level, 5) + 1)
    where k.id = r.catch_id and k.profile_id = p_profile returning k.level into v_lv;
  end if;
  update public.pokehub_dungeon x set started_at = null, best_floor = greatest(x.best_floor, v_floor),
    clears = x.clears + v_clear::int, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  select w.coins into v_wallet from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_dungeon_json(r) || jsonb_build_object('reason', null, 'clear', v_clear, 'floor', v_floor, 'found', v_found,
    'coins_gained', v_coins, 'ultra', case when v_clear then 2 else 0 end, 'level', v_lv, 'coins', v_wallet);
end $$;

revoke all on function public.pokehub_dungeon_state(uuid, text) from public;
revoke all on function public.pokehub_dungeon_start(uuid, text, bigint) from public;
revoke all on function public.pokehub_dungeon_end(uuid, text, int, int, boolean) from public;
grant execute on function public.pokehub_dungeon_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_dungeon_start(uuid, text, bigint) to anon, authenticated;
grant execute on function public.pokehub_dungeon_end(uuid, text, int, int, boolean) to anon, authenticated;

notify pgrst, 'reload schema';
