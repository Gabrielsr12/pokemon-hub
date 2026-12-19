-- v41 (2026-12-19): Reide da semana (chefe lendário compartilhado por todos os treinadores; ideia dos reides de Pokémon GO e das
-- batalhas Max/Tera, com regras próprias). Rode depois da 0035. Pode rodar de novo sem problema.
-- Para desfazer: supabase/desfazer/0036_reide_desfazer.sql.
--
-- Toda segunda-feira (meia-noite de Brasília) aparece um chefe lendário novo com 50.000 de vida, a MESMA para todo mundo
-- (o primeiro, que nasce no meio da semana, vem com menos vida, proporcional aos dias que faltam).
-- Cada treinador tem 3 ataques por dia. Um ataque precisa durar pelo menos 20 s e tira no máximo 3.000 de vida.
-- Cada ataque paga 1 PokéMoeda a cada 50 de dano (até 60). Quem dá o golpe final ganha +100.
-- Quando o chefe cai, todo treinador que causou dano pega o prêmio da semana: 250 PokéMoedas e 2 Ultra Balls,
-- e mais 1 Diamante para quem causou 5.000 ou mais. O prêmio fica guardado até ser pego (as 2 últimas semanas aparecem).

create table if not exists public.pokehub_raid (
  week date primary key,
  species int not null,
  max_hp int not null,
  hp int not null,
  defeated_at timestamptz,
  final_by uuid references public.pokehub_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.pokehub_raid enable row level security;
revoke all on public.pokehub_raid from anon, authenticated;

create table if not exists public.pokehub_raid_hit (
  week date not null references public.pokehub_raid(week) on delete cascade,
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  damage int not null default 0,
  attacks int not null default 0,
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  attacks_today int not null default 0,
  started_at timestamptz,
  claimed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (week, profile_id)
);
alter table public.pokehub_raid_hit enable row level security;
revoke all on public.pokehub_raid_hit from anon, authenticated;

create or replace function public.pokehub_raid_week()
returns date language sql stable set search_path = '' as $$
  select date_trunc('week', now() at time zone 'America/Sao_Paulo')::date;
$$;

-- chefe da semana (cria na primeira visita da semana; a lista dá a volta)
create or replace function public.pokehub_raid_boss(p_week date)
returns public.pokehub_raid language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_raid;
  v_list int[] := array[144, 145, 146, 150, 243, 244, 245, 249, 250, 377, 378, 379, 380, 381, 382, 383, 384, 480, 481, 482,
                        483, 484, 485, 486, 487, 488, 491, 638, 639, 640, 641, 642, 643, 644, 645, 646, 716, 717, 718, 785,
                        786, 787, 788, 791, 792, 800, 888, 889, 890, 894, 895, 1001, 1002, 1003, 1004, 1007, 1008];
  v_n int := ((p_week - date '2026-12-14') / 7)::int;
  -- chefe que nasce no meio da semana (ex.: a primeira, no sábado) vem com menos vida: 50.000 × dias que faltam / 7, mínimo 15.000
  v_hp int := greatest(15000, (round(50000.0 * least(7, greatest(1, (p_week + 7) - (now() at time zone 'America/Sao_Paulo')::date)) / 7 / 1000) * 1000)::int);
begin
  insert into public.pokehub_raid (week, species, max_hp, hp)
  values (p_week, v_list[1 + ((v_n % array_length(v_list, 1)) + array_length(v_list, 1)) % array_length(v_list, 1)], v_hp, v_hp)
  on conflict (week) do nothing;
  select * into r from public.pokehub_raid x where x.week = p_week;
  return r;
end $$;
revoke all on function public.pokehub_raid_boss(date) from public, anon, authenticated;

create or replace function public.pokehub_raid_mine(p_profile uuid, p_week date)
returns public.pokehub_raid_hit language plpgsql security definer set search_path = '' as $$
declare h public.pokehub_raid_hit; v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform public.pokehub_raid_boss(p_week);
  insert into public.pokehub_raid_hit (week, profile_id) values (p_week, p_profile) on conflict (week, profile_id) do nothing;
  select * into h from public.pokehub_raid_hit x where x.week = p_week and x.profile_id = p_profile for update;
  if h.day <> v_day then
    update public.pokehub_raid_hit x set day = v_day, attacks_today = 0 where x.week = p_week and x.profile_id = p_profile returning * into h;
  end if;
  return h;
end $$;
revoke all on function public.pokehub_raid_mine(uuid, date) from public, anon, authenticated;

create or replace function public.pokehub_raid_json(p_profile uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with w as (select public.pokehub_raid_week() wk),
  b as (select r.* from public.pokehub_raid r, w where r.week = w.wk),
  me as (select h.* from public.pokehub_raid_hit h, w where h.week = w.wk and h.profile_id = p_profile)
  select jsonb_build_object(
    'week', (select wk from w),
    'ends_at', (((select wk from w) + 7)::timestamp at time zone 'America/Sao_Paulo'),
    'next_reset', public.pokehub_br_next(),
    'boss', (select jsonb_build_object('species', b.species, 'max_hp', b.max_hp, 'hp', b.hp, 'defeated', b.defeated_at is not null,
                    'defeated_at', b.defeated_at, 'final_by', (select p.nickname from public.pokehub_profiles p where p.id = b.final_by)) from b),
    'me', coalesce((select jsonb_build_object('damage', me.damage, 'attacks', me.attacks,
                    'attacks_today', case when me.day = (now() at time zone 'America/Sao_Paulo')::date then me.attacks_today else 0 end) from me),
                   jsonb_build_object('damage', 0, 'attacks', 0, 'attacks_today', 0)),
    'day_limit', 3, 'max_hit', 3000,
    'players', (select count(*) from public.pokehub_raid_hit h, w where h.week = w.wk and h.damage > 0),
    'top', coalesce((select jsonb_agg(t) from (
              select p.nickname, p.avatar, h.damage from public.pokehub_raid_hit h join public.pokehub_profiles p on p.id = h.profile_id, w
              where h.week = w.wk and h.damage > 0 order by h.damage desc, h.updated_at limit 5) t), '[]'::jsonb),
    'claims', coalesce((select jsonb_agg(jsonb_build_object('week', h.week, 'species', r.species, 'damage', h.damage) order by h.week desc)
              from public.pokehub_raid_hit h join public.pokehub_raid r on r.week = h.week
              where h.profile_id = p_profile and h.damage > 0 and not h.claimed and r.defeated_at is not null
                and h.week >= (select wk from w) - 7), '[]'::jsonb));
$$;
revoke all on function public.pokehub_raid_json(uuid) from public, anon, authenticated;

create or replace function public.pokehub_raid_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_raid_mine(p_profile, public.pokehub_raid_week());
  return public.pokehub_raid_json(p_profile);
end $$;

create or replace function public.pokehub_raid_start(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare h public.pokehub_raid_hit; b public.pokehub_raid; v_week date := public.pokehub_raid_week();
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  h := public.pokehub_raid_mine(p_profile, v_week);
  select * into b from public.pokehub_raid x where x.week = v_week;
  if b.defeated_at is not null then raise exception 'chefe derrotado' using errcode = 'P0001'; end if;
  if h.attacks_today >= 3 then raise exception 'limite do dia' using errcode = 'P0001'; end if;
  update public.pokehub_raid_hit x set started_at = now(), updated_at = now() where x.week = v_week and x.profile_id = p_profile;
  return public.pokehub_raid_json(p_profile);
end $$;

-- reason: null (valeu), 'sem_ataque', 'rapido' (< 20 s), 'derrotado' (outro treinador derrubou o chefe antes)
create or replace function public.pokehub_raid_hit(p_profile uuid, p_secret text, p_damage int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare h public.pokehub_raid_hit; b public.pokehub_raid; v_week date := public.pokehub_raid_week();
  v_dmg int; v_gain int; v_final boolean := false; v_coins int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  h := public.pokehub_raid_mine(p_profile, v_week);
  if h.started_at is null or now() - h.started_at > interval '15 minutes' then
    return public.pokehub_raid_json(p_profile) || jsonb_build_object('reason', 'sem_ataque', 'gained', 0, 'dealt', 0);
  end if;
  if now() - h.started_at < interval '20 seconds' then
    update public.pokehub_raid_hit x set started_at = null where x.week = v_week and x.profile_id = p_profile;
    return public.pokehub_raid_json(p_profile) || jsonb_build_object('reason', 'rapido', 'gained', 0, 'dealt', 0);
  end if;
  select * into b from public.pokehub_raid x where x.week = v_week for update;
  if b.defeated_at is not null then
    update public.pokehub_raid_hit x set started_at = null where x.week = v_week and x.profile_id = p_profile;
    return public.pokehub_raid_json(p_profile) || jsonb_build_object('reason', 'derrotado', 'gained', 0, 'dealt', 0);
  end if;
  v_dmg := least(greatest(coalesce(p_damage, 0), 0), 3000, b.hp);
  v_final := v_dmg > 0 and v_dmg >= b.hp;
  update public.pokehub_raid x set hp = x.hp - v_dmg,
    defeated_at = case when v_final then now() else null end, final_by = case when v_final then p_profile else x.final_by end
  where x.week = v_week;
  v_gain := least(60, v_dmg / 50) + case when v_final then 100 else 0 end;
  if v_gain > 0 then perform public.pokehub_give(p_profile, 'coins', v_gain); end if;
  update public.pokehub_raid_hit x set started_at = null, damage = x.damage + v_dmg, attacks = x.attacks + 1,
    attacks_today = x.attacks_today + 1, updated_at = now()
  where x.week = v_week and x.profile_id = p_profile;
  select w.coins into v_coins from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_raid_json(p_profile) || jsonb_build_object('reason', null, 'dealt', v_dmg, 'gained', v_gain, 'final', v_final, 'coins', v_coins);
end $$;

create or replace function public.pokehub_raid_claim(p_profile uuid, p_secret text, p_week date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare h public.pokehub_raid_hit; b public.pokehub_raid; v_g jsonb; v_items jsonb := '[]'::jsonb; v_coins int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into b from public.pokehub_raid x where x.week = p_week;
  select * into h from public.pokehub_raid_hit x where x.week = p_week and x.profile_id = p_profile for update;
  if b.week is null or b.defeated_at is null or h.week is null or h.damage <= 0 then raise exception 'sem premio' using errcode = 'P0001'; end if;
  if h.claimed then raise exception 'ja pegou' using errcode = 'P0001'; end if;
  update public.pokehub_raid_hit x set claimed = true, updated_at = now() where x.week = p_week and x.profile_id = p_profile;
  v_g := public.pokehub_give(p_profile, 'coins', 250); v_items := v_items || jsonb_build_array(v_g);
  v_g := public.pokehub_give(p_profile, 'ultra', 2); v_items := v_items || jsonb_build_array(v_g);
  if h.damage >= 5000 then v_g := public.pokehub_give(p_profile, 'diamonds', 1); v_items := v_items || jsonb_build_array(v_g); end if;
  select w.coins into v_coins from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_raid_json(p_profile) || jsonb_build_object('items', v_items, 'diamond', h.damage >= 5000, 'coins', v_coins);
end $$;

revoke all on function public.pokehub_raid_week() from public;
grant execute on function public.pokehub_raid_week() to anon, authenticated;
revoke all on function public.pokehub_raid_state(uuid, text) from public;
revoke all on function public.pokehub_raid_start(uuid, text) from public;
revoke all on function public.pokehub_raid_hit(uuid, text, int) from public;
revoke all on function public.pokehub_raid_claim(uuid, text, date) from public;
grant execute on function public.pokehub_raid_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_raid_start(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_raid_hit(uuid, text, int) to anon, authenticated;
grant execute on function public.pokehub_raid_claim(uuid, text, date) to anon, authenticated;

notify pgrst, 'reload schema';
