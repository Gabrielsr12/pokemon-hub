-- v67 (2026-12-21): Pomar de Frutas (#pomar). Minijogo com regras próprias: plantar frutas em 6 canteiros, regar a cada
-- fase e colher. Rode depois da 0046. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0047_pomar_desfazer.sql.
--
-- Cada fruta tem um tempo para crescer (relógio do servidor), dividido em 4 fases: semente, broto, muda e flor; depois
-- vêm os frutos. Em cada uma das 4 fases dá para regar 1 vez; cada rega rende +1 fruta (colheita de 2 a 6 frutas).
--   oran 2 h (vende por 6)   pecha 3 h (8)   rawst 4 h (10)   sitrus 6 h (18)   lum 8 h (30)
-- As frutas ficam guardadas (até 999 de cada) e podem: virar doce (3 frutas -> 1 doce), ser vendidas por PokéMoedas
-- ou, no caso da Oran e da Sitrus, ir para a bolsa de batalha (até 10 de cada, como na loja).

create table if not exists public.pokehub_orchard_plot (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  slot int not null check (slot between 0 and 5),
  berry text not null,
  planted_at timestamptz not null default now(),
  watered int not null default 0,      -- bits 0-3: fase regada
  primary key (profile_id, slot)
);
alter table public.pokehub_orchard_plot enable row level security;
revoke all on public.pokehub_orchard_plot from anon, authenticated;

create table if not exists public.pokehub_berry (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  berry text not null,
  qty int not null default 0 check (qty between 0 and 999),
  harvested int not null default 0,
  primary key (profile_id, berry)
);
alter table public.pokehub_berry enable row level security;
revoke all on public.pokehub_berry from anon, authenticated;

-- fruta -> minutos para crescer e preço de venda
create or replace function public.pokehub_berry_info(p_berry text)
returns jsonb language sql immutable set search_path = '' as $$
  select case p_berry when 'oran' then '{"min":120,"price":6}'::jsonb when 'pecha' then '{"min":180,"price":8}'::jsonb
    when 'rawst' then '{"min":240,"price":10}'::jsonb when 'sitrus' then '{"min":360,"price":18}'::jsonb
    when 'lum' then '{"min":480,"price":30}'::jsonb end;
$$;
revoke all on function public.pokehub_berry_info(text) from public, anon, authenticated;

-- fase atual: 0 semente, 1 broto, 2 muda, 3 flor, 4 frutos
create or replace function public.pokehub_orchard_stage(p public.pokehub_orchard_plot)
returns int language sql stable set search_path = '' as $$
  select least(4, floor(extract(epoch from (now() - p.planted_at)) / 60 * 4 / ((public.pokehub_berry_info(p.berry)->>'min')::numeric))::int);
$$;
revoke all on function public.pokehub_orchard_stage(public.pokehub_orchard_plot) from public, anon, authenticated;

create or replace function public.pokehub_orchard_json(p_profile uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'server_now', now(),
    'plots', coalesce((select jsonb_agg(jsonb_build_object('slot', p.slot, 'berry', p.berry, 'planted_at', p.planted_at, 'watered', p.watered,
        'stage', public.pokehub_orchard_stage(p), 'grow_min', (public.pokehub_berry_info(p.berry)->>'min')::int,
        'yield', 2 + (p.watered & 1) + ((p.watered >> 1) & 1) + ((p.watered >> 2) & 1) + ((p.watered >> 3) & 1)) order by p.slot)
      from public.pokehub_orchard_plot p where p.profile_id = p_profile), '[]'::jsonb),
    'berries', coalesce((select jsonb_object_agg(b.berry, b.qty) from public.pokehub_berry b where b.profile_id = p_profile and b.qty > 0), '{}'::jsonb),
    'harvested', coalesce((select sum(b.harvested) from public.pokehub_berry b where b.profile_id = p_profile), 0));
$$;
revoke all on function public.pokehub_orchard_json(uuid) from public, anon, authenticated;

create or replace function public.pokehub_orchard_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_orchard_json(p_profile);
end $$;

create or replace function public.pokehub_orchard_plant(p_profile uuid, p_secret text, p_slot int, p_berry text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_slot is null or p_slot not between 0 and 5 or public.pokehub_berry_info(p_berry) is null then raise exception 'canteiro invalido' using errcode = '22023'; end if;
  insert into public.pokehub_orchard_plot (profile_id, slot, berry) values (p_profile, p_slot, p_berry)
  on conflict (profile_id, slot) do nothing;
  if not found then raise exception 'canteiro ocupado' using errcode = 'P0001'; end if;
  return public.pokehub_orchard_json(p_profile);
end $$;

create or replace function public.pokehub_orchard_water(p_profile uuid, p_secret text, p_slot int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare p public.pokehub_orchard_plot; v_st int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into p from public.pokehub_orchard_plot x where x.profile_id = p_profile and x.slot = p_slot for update;
  if p.slot is null then raise exception 'canteiro vazio' using errcode = 'P0001'; end if;
  v_st := public.pokehub_orchard_stage(p);
  if v_st >= 4 then raise exception 'ja deu frutos' using errcode = 'P0001'; end if;
  if (p.watered >> v_st) & 1 = 1 then raise exception 'ja regado' using errcode = 'P0001'; end if;
  update public.pokehub_orchard_plot x set watered = x.watered | (1 << v_st) where x.profile_id = p_profile and x.slot = p_slot;
  return public.pokehub_orchard_json(p_profile);
end $$;

create or replace function public.pokehub_orchard_harvest(p_profile uuid, p_secret text, p_slot int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare p public.pokehub_orchard_plot; v_n int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into p from public.pokehub_orchard_plot x where x.profile_id = p_profile and x.slot = p_slot for update;
  if p.slot is null then raise exception 'canteiro vazio' using errcode = 'P0001'; end if;
  if public.pokehub_orchard_stage(p) < 4 then raise exception 'ainda crescendo' using errcode = 'P0001'; end if;
  v_n := 2 + (p.watered & 1) + ((p.watered >> 1) & 1) + ((p.watered >> 2) & 1) + ((p.watered >> 3) & 1);
  delete from public.pokehub_orchard_plot x where x.profile_id = p_profile and x.slot = p_slot;
  insert into public.pokehub_berry as b (profile_id, berry, qty, harvested) values (p_profile, p.berry, v_n, v_n)
  on conflict (profile_id, berry) do update set qty = least(999, b.qty + v_n), harvested = b.harvested + v_n;
  return public.pokehub_orchard_json(p_profile) || jsonb_build_object('got', v_n, 'berry', p.berry);
end $$;

-- p_mode: 'doce' (3 frutas -> 1 doce), 'vender' (preço por fruta), 'bolsa' (Oran e Sitrus para a bolsa de batalha)
create or replace function public.pokehub_orchard_use(p_profile uuid, p_secret text, p_berry text, p_mode text, p_qty int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_have int; v_q int := greatest(1, least(coalesce(p_qty, 1), 999)); v_coins int := 0; v_g jsonb; v_wallet int; v_out int := 0;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if public.pokehub_berry_info(p_berry) is null or p_mode not in ('doce', 'vender', 'bolsa') then raise exception 'uso invalido' using errcode = '22023'; end if;
  if p_mode = 'bolsa' and p_berry not in ('oran', 'sitrus') then raise exception 'uso invalido' using errcode = '22023'; end if;
  if p_mode = 'doce' then v_q := v_q * 3; end if;
  select b.qty into v_have from public.pokehub_berry b where b.profile_id = p_profile and b.berry = p_berry for update;
  if coalesce(v_have, 0) < v_q then raise exception 'frutas insuficientes' using errcode = 'P0001'; end if;
  if p_mode = 'doce' then v_out := v_q / 3; v_g := public.pokehub_give(p_profile, 'candy', v_out);
  elsif p_mode = 'vender' then v_coins := v_q * (public.pokehub_berry_info(p_berry)->>'price')::int; v_g := public.pokehub_give(p_profile, 'coins', v_coins);
  else v_out := v_q; v_g := public.pokehub_give(p_profile, p_berry, v_q, true);   -- bolsa cheia: erro 'sem espaco'
  end if;
  update public.pokehub_berry b set qty = b.qty - v_q where b.profile_id = p_profile and b.berry = p_berry;
  select w.coins into v_wallet from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_orchard_json(p_profile) || jsonb_build_object('mode', p_mode, 'used', v_q, 'made', v_out, 'coins_gained', v_coins, 'coins', v_wallet,
    'candy', (select x.candy from public.pokehub_balls x where x.profile_id = p_profile));
end $$;

revoke all on function public.pokehub_orchard_state(uuid, text) from public;
revoke all on function public.pokehub_orchard_plant(uuid, text, int, text) from public;
revoke all on function public.pokehub_orchard_water(uuid, text, int) from public;
revoke all on function public.pokehub_orchard_harvest(uuid, text, int) from public;
revoke all on function public.pokehub_orchard_use(uuid, text, text, text, int) from public;
grant execute on function public.pokehub_orchard_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_orchard_plant(uuid, text, int, text) to anon, authenticated;
grant execute on function public.pokehub_orchard_water(uuid, text, int) to anon, authenticated;
grant execute on function public.pokehub_orchard_harvest(uuid, text, int) to anon, authenticated;
grant execute on function public.pokehub_orchard_use(uuid, text, text, text, int) to anon, authenticated;

notify pgrst, 'reload schema';
