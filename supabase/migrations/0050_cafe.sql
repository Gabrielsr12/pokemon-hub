-- v70 (2026-12-21): Café da Vila (#cafe). Minijogo com regras próprias: um turno de 90 s atrás do balcão preparando os
-- pedidos dos Pokémon clientes (base + extra + cobertura) antes que a paciência deles acabe.
-- Rode depois da 0049. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0050_cafe_desfazer.sql.
--
-- Até 3 turnos por dia (meia-noite de Brasília; conta quando começa). O servidor guarda o começo do turno por 5 minutos.
-- No fim o site manda quantos pedidos serviu e quantos foram perfeitos (servidos com mais da metade da paciência);
-- o servidor limita a 1 pedido a cada 3 s de turno (até 30). Prêmio: 6 PokéMoedas por pedido + 3 por perfeito;
-- com 12 pedidos ou mais no turno, ganha também 1 doce.

create table if not exists public.pokehub_cafe (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  shifts_today int not null default 0,
  started_at timestamptz,
  best_served int not null default 0,
  total_served int not null default 0,
  total_shifts int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_cafe enable row level security;
revoke all on public.pokehub_cafe from anon, authenticated;

create or replace function public.pokehub_cafe_lock(p_profile uuid)
returns public.pokehub_cafe language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_cafe; v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.pokehub_cafe (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into r from public.pokehub_cafe x where x.profile_id = p_profile for update;
  if r.day <> v_day then
    update public.pokehub_cafe x set day = v_day, shifts_today = 0 where x.profile_id = p_profile returning * into r;
  end if;
  return r;
end $$;
revoke all on function public.pokehub_cafe_lock(uuid) from public, anon, authenticated;

create or replace function public.pokehub_cafe_json(r public.pokehub_cafe)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('shifts_today', r.shifts_today, 'day_limit', 3, 'best_served', r.best_served, 'total_served', r.total_served,
    'total_shifts', r.total_shifts, 'next_reset', public.pokehub_br_next());
$$;
revoke all on function public.pokehub_cafe_json(public.pokehub_cafe) from public, anon, authenticated;

create or replace function public.pokehub_cafe_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_cafe_json(public.pokehub_cafe_lock(p_profile));
end $$;

create or replace function public.pokehub_cafe_start(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_cafe;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_cafe_lock(p_profile);
  if r.shifts_today >= 3 then raise exception 'limite do dia' using errcode = 'P0001'; end if;
  update public.pokehub_cafe x set started_at = now(), shifts_today = x.shifts_today + 1, total_shifts = x.total_shifts + 1, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  return public.pokehub_cafe_json(r);
end $$;

-- reason: null (valeu), 'sem_turno'
create or replace function public.pokehub_cafe_end(p_profile uuid, p_secret text, p_served int, p_perfect int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_cafe; v_secs numeric; v_served int; v_perf int; v_coins int; v_candy int := 0; v_g jsonb; v_wallet int; v_rec boolean;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_cafe_lock(p_profile);
  if r.started_at is null or now() - r.started_at > interval '5 minutes' then
    return public.pokehub_cafe_json(r) || jsonb_build_object('reason', 'sem_turno', 'coins_gained', 0, 'candy_gained', 0);
  end if;
  v_secs := extract(epoch from now() - r.started_at);
  v_served := greatest(0, least(coalesce(p_served, 0), 30, floor(v_secs / 3)::int));
  v_perf := greatest(0, least(coalesce(p_perfect, 0), v_served));
  v_coins := v_served * 6 + v_perf * 3;
  if v_coins > 0 then v_g := public.pokehub_give(p_profile, 'coins', v_coins); end if;
  if v_served >= 12 then v_candy := 1; v_g := public.pokehub_give(p_profile, 'candy', 1); end if;
  v_rec := v_served > r.best_served;
  update public.pokehub_cafe x set started_at = null, best_served = greatest(x.best_served, v_served), total_served = x.total_served + v_served, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  select w.coins into v_wallet from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_cafe_json(r) || jsonb_build_object('reason', null, 'served', v_served, 'perfect', v_perf, 'record', v_rec,
    'coins_gained', v_coins, 'candy_gained', v_candy, 'coins', v_wallet);
end $$;

revoke all on function public.pokehub_cafe_state(uuid, text) from public;
revoke all on function public.pokehub_cafe_start(uuid, text) from public;
revoke all on function public.pokehub_cafe_end(uuid, text, int, int) from public;
grant execute on function public.pokehub_cafe_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_cafe_start(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_cafe_end(uuid, text, int, int) to anon, authenticated;

notify pgrst, 'reload schema';
