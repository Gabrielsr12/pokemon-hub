-- v44 (2026-12-19): Creche Pokémon (ideia das creches dos jogos principais, com regras próprias). Rode depois da 0037.
-- Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0038_creche_desfazer.sql.
--
-- Você deixa 2 Pokémon do seu PC na creche (lendários e míticos não entram; dois Ditto também não). Com o tempo eles
-- deixam um OVO, que choca na hora em que você o pega: nasce a primeira forma da espécie de um dos pais (Ditto nunca
-- passa a espécie), no nível 1, gostando muito de você. O tempo até o ovo depende de como os pais se dão:
--   mesma família (mesma primeira forma) -> 2 h;   mesmo tipo ou um deles é Ditto -> 3 h;   o resto -> 6 h.
-- Só cabe 1 ovo esperando por vez; até 3 ovos por dia (meia-noite de Brasília). Trocar o par recomeça o tempo.
-- A cada ovo, cada pai ganha 1 nível (até o 100). Brilhante: 1 em 64, ou 1 em 24 se um dos pais for brilhante.

create table if not exists public.pokehub_daycare (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  a bigint,
  b bigint,
  since timestamptz,
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  eggs_today int not null default 0,
  total int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_daycare enable row level security;
revoke all on public.pokehub_daycare from anon, authenticated;

-- primeira forma da espécie (segue as evoluções para trás)
create or replace function public.pokehub_base_species(p_sp int)
returns int language plpgsql stable set search_path = '' as $$
declare v int := p_sp; v_prev int; n int := 0;
begin
  loop
    select e.from_id into v_prev from public.pokehub_evolutions e where e.to_id = v order by e.from_id limit 1;
    exit when v_prev is null or n > 5;
    v := v_prev; n := n + 1;
  end loop;
  return v;
end $$;
revoke all on function public.pokehub_base_species(int) from public;
grant execute on function public.pokehub_base_species(int) to anon, authenticated;

create or replace function public.pokehub_daycare_lock(p_profile uuid)
returns public.pokehub_daycare language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_daycare; v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.pokehub_daycare (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into r from public.pokehub_daycare x where x.profile_id = p_profile for update;
  if r.day <> v_day then
    update public.pokehub_daycare x set day = v_day, eggs_today = 0 where x.profile_id = p_profile returning * into r;
  end if;
  -- um pai que saiu do PC (troca ou soltura) sai da creche
  if (r.a is not null and not exists (select 1 from public.pokehub_catches c where c.id = r.a and c.profile_id = p_profile))
  or (r.b is not null and not exists (select 1 from public.pokehub_catches c where c.id = r.b and c.profile_id = p_profile)) then
    update public.pokehub_daycare x set
      a = case when exists (select 1 from public.pokehub_catches c where c.id = x.a and c.profile_id = p_profile) then x.a end,
      b = case when exists (select 1 from public.pokehub_catches c where c.id = x.b and c.profile_id = p_profile) then x.b end,
      since = null, updated_at = now()
    where x.profile_id = p_profile returning * into r;
  end if;
  return r;
end $$;
revoke all on function public.pokehub_daycare_lock(uuid) from public, anon, authenticated;

-- como o par se dá: 'otimo' (2 h), 'bom' (3 h), 'pouco' (6 h) ou null (não dá ovo)
create or replace function public.pokehub_daycare_compat(p_a int, p_b int)
returns text language sql stable set search_path = '' as $$
  select case
    when p_a is null or p_b is null then null
    when p_a = 132 and p_b = 132 then null
    when exists (select 1 from public.pokehub_species s where s.id in (p_a, p_b) and (s.legendary or s.mythical)) then null
    when p_a <> 132 and p_b <> 132 and public.pokehub_base_species(p_a) = public.pokehub_base_species(p_b) then 'otimo'
    when p_a = 132 or p_b = 132 then 'bom'
    when exists (select 1 from public.pokehub_species x, public.pokehub_species y where x.id = p_a and y.id = p_b
                 and (x.t1 in (y.t1, coalesce(y.t2, '-')) or coalesce(x.t2, '+') in (y.t1, coalesce(y.t2, '-')))) then 'bom'
    else 'pouco' end;
$$;
revoke all on function public.pokehub_daycare_compat(int, int) from public, anon, authenticated;

create or replace function public.pokehub_daycare_json(p_profile uuid, r public.pokehub_daycare)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare ca public.pokehub_catches; cb public.pokehub_catches; v_c text; v_h int; v_ready timestamptz; v_eggs jsonb := '[]'::jsonb;
begin
  select * into ca from public.pokehub_catches c where c.id = r.a and c.profile_id = p_profile;
  select * into cb from public.pokehub_catches c where c.id = r.b and c.profile_id = p_profile;
  v_c := public.pokehub_daycare_compat(ca.species, cb.species);
  v_h := case v_c when 'otimo' then 2 when 'bom' then 3 when 'pouco' then 6 end;
  if v_c is not null and r.since is not null then v_ready := r.since + make_interval(hours => v_h); end if;
  if v_c is not null then
    v_eggs := (select coalesce(jsonb_agg(distinct public.pokehub_base_species(s)), '[]'::jsonb)
               from unnest(array[ca.species, cb.species]) s where s <> 132);
  end if;
  return jsonb_build_object('a', r.a, 'b', r.b, 'a_species', ca.species, 'b_species', cb.species, 'compat', v_c, 'hours', v_h,
    'since', r.since, 'ready_at', v_ready, 'ready', v_ready is not null and v_ready <= now() and r.eggs_today < 3,
    'egg_species', v_eggs, 'eggs_today', r.eggs_today, 'day_limit', 3, 'total', r.total,
    'next_reset', public.pokehub_br_next(), 'server_now', now());
end $$;
revoke all on function public.pokehub_daycare_json(uuid, public.pokehub_daycare) from public, anon, authenticated;

create or replace function public.pokehub_daycare_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_daycare_json(p_profile, public.pokehub_daycare_lock(p_profile));
end $$;

-- deixa (ou tira) os pais: p_a / p_b = id da captura ou null
create or replace function public.pokehub_daycare_set(p_profile uuid, p_secret text, p_a bigint, p_b bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_daycare; v_sa int; v_sb int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_daycare_lock(p_profile);
  if p_a is not null and p_a = p_b then raise exception 'mesmo pokemon' using errcode = '22023'; end if;
  if p_a is not null then
    select c.species into v_sa from public.pokehub_catches c where c.id = p_a and c.profile_id = p_profile;
    if v_sa is null then raise exception 'pokemon nao e seu' using errcode = '22023'; end if;
  end if;
  if p_b is not null then
    select c.species into v_sb from public.pokehub_catches c where c.id = p_b and c.profile_id = p_profile;
    if v_sb is null then raise exception 'pokemon nao e seu' using errcode = '22023'; end if;
  end if;
  if exists (select 1 from public.pokehub_species s where s.id in (v_sa, v_sb) and (s.legendary or s.mythical)) then
    raise exception 'lendario nao entra' using errcode = '22023';
  end if;
  if r.a is not distinct from p_a and r.b is not distinct from p_b then
    return public.pokehub_daycare_json(p_profile, r);
  end if;
  update public.pokehub_daycare x set a = p_a, b = p_b,
    since = case when p_a is not null and p_b is not null then now() end, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  return public.pokehub_daycare_json(p_profile, r);
end $$;

-- pega o ovo pronto: ele choca na hora
create or replace function public.pokehub_daycare_collect(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_daycare; ca public.pokehub_catches; cb public.pokehub_catches; v_c text; v_h int;
  v_from int; v_sp int; v_sh boolean; v_id bigint; v_new boolean;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_daycare_lock(p_profile);
  select * into ca from public.pokehub_catches c where c.id = r.a and c.profile_id = p_profile;
  select * into cb from public.pokehub_catches c where c.id = r.b and c.profile_id = p_profile;
  v_c := public.pokehub_daycare_compat(ca.species, cb.species);
  if v_c is null or r.since is null then raise exception 'sem ovo' using errcode = 'P0001'; end if;
  if r.eggs_today >= 3 then raise exception 'limite do dia' using errcode = 'P0001'; end if;
  v_h := case v_c when 'otimo' then 2 when 'bom' then 3 else 6 end;
  if now() < r.since + make_interval(hours => v_h) then raise exception 'ovo nao esta pronto' using errcode = 'P0001'; end if;
  v_from := case when ca.species = 132 then cb.species when cb.species = 132 then ca.species
                 when random() < 0.5 then ca.species else cb.species end;
  v_sp := public.pokehub_base_species(v_from);
  v_sh := random() < case when ca.shiny or cb.shiny then 1.0 / 24 else 1.0 / 64 end;
  v_new := not exists (select 1 from public.pokehub_catches c where c.profile_id = p_profile and c.species = v_sp);
  insert into public.pokehub_catches (profile_id, species, shiny, level, friendship, origin)
  values (p_profile, v_sp, v_sh, 1, 120, 'creche') returning id into v_id;
  update public.pokehub_catches c set level = least(100, c.level + 1) where c.id in (ca.id, cb.id);
  update public.pokehub_daycare x set since = now(), eggs_today = x.eggs_today + 1, total = x.total + 1, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  return public.pokehub_daycare_json(p_profile, r)
    || jsonb_build_object('catch_id', v_id, 'species', v_sp, 'shiny', v_sh, 'level', 1, 'is_new', v_new, 'from_species', v_from);
end $$;

revoke all on function public.pokehub_daycare_state(uuid, text) from public;
revoke all on function public.pokehub_daycare_set(uuid, text, bigint, bigint) from public;
revoke all on function public.pokehub_daycare_collect(uuid, text) from public;
grant execute on function public.pokehub_daycare_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_daycare_set(uuid, text, bigint, bigint) to anon, authenticated;
grant execute on function public.pokehub_daycare_collect(uuid, text) to anon, authenticated;

notify pgrst, 'reload schema';
