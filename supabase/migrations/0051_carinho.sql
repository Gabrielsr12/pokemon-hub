-- v71 (2026-12-21): Carinho e amizade (#carinho). Minijogo com regras próprias: escolha um Pokémon do PC para fazer
-- carinho, brincar de pegar corações e dar petiscos (frutas do Pomar). Cada um sobe a amizade; amizade alta dá presente.
-- Rode depois da 0050. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0051_carinho_desfazer.sql.
--
-- Por dia (meia-noite de Brasília, somando todos os Pokémon): 3 carinhos (+3 de amizade cada), 3 brincadeiras
-- (+1 a +5, conforme os corações pegos) e 5 petiscos (gasta 1 fruta do Pomar: Oran/Pecha/Rawst +4, Sitrus +6, Lum +8).
-- Amizade vai até 255 = 5 corações (51 cada). Presente da amizade: 1 por dia, de um Pokémon com 2 corações ou mais:
-- 15 PokéMoedas por coração e, com 5 corações, 1 Ultra Ball.

create table if not exists public.pokehub_amie (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  pets_today int not null default 0,
  plays_today int not null default 0,
  snacks_today int not null default 0,
  gift_day date,
  last_act timestamptz,
  total int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_amie enable row level security;
revoke all on public.pokehub_amie from anon, authenticated;

create or replace function public.pokehub_amie_lock(p_profile uuid)
returns public.pokehub_amie language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_amie; v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.pokehub_amie (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into r from public.pokehub_amie x where x.profile_id = p_profile for update;
  if r.day <> v_day then
    update public.pokehub_amie x set day = v_day, pets_today = 0, plays_today = 0, snacks_today = 0 where x.profile_id = p_profile returning * into r;
  end if;
  return r;
end $$;
revoke all on function public.pokehub_amie_lock(uuid) from public, anon, authenticated;

create or replace function public.pokehub_amie_json(r public.pokehub_amie)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('pets_today', r.pets_today, 'plays_today', r.plays_today, 'snacks_today', r.snacks_today,
    'limits', jsonb_build_object('carinho', 3, 'brincar', 3, 'petisco', 5),
    'gift_ready', r.gift_day is distinct from r.day, 'total', r.total, 'next_reset', public.pokehub_br_next(),
    'berries', coalesce((select jsonb_object_agg(b.berry, b.qty) from public.pokehub_berry b where b.profile_id = r.profile_id and b.qty > 0), '{}'::jsonb));
$$;
revoke all on function public.pokehub_amie_json(public.pokehub_amie) from public, anon, authenticated;

create or replace function public.pokehub_amie_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_amie_json(public.pokehub_amie_lock(p_profile));
end $$;

-- p_kind: 'carinho', 'brincar' (p_score = corações pegos) ou 'petisco' (p_berry = fruta do Pomar)
create or replace function public.pokehub_amie_act(p_profile uuid, p_secret text, p_catch bigint, p_kind text, p_score int, p_berry text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_amie; v_gain int; v_f int; v_before int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select c.friendship into v_before from public.pokehub_catches c where c.id = p_catch and c.profile_id = p_profile;
  if v_before is null then raise exception 'pokemon nao encontrado' using errcode = 'P0002'; end if;
  r := public.pokehub_amie_lock(p_profile);
  if r.last_act is not null and now() - r.last_act < interval '4 seconds' then raise exception 'calma' using errcode = 'P0001'; end if;
  if p_kind = 'carinho' then
    if r.pets_today >= 3 then raise exception 'limite do dia' using errcode = 'P0001'; end if;
    v_gain := 3;
    update public.pokehub_amie x set pets_today = x.pets_today + 1 where x.profile_id = p_profile;
  elsif p_kind = 'brincar' then
    if r.plays_today >= 3 then raise exception 'limite do dia' using errcode = 'P0001'; end if;
    v_gain := 1 + least(4, greatest(0, coalesce(p_score, 0)) / 3);
    update public.pokehub_amie x set plays_today = x.plays_today + 1 where x.profile_id = p_profile;
  elsif p_kind = 'petisco' then
    if r.snacks_today >= 5 then raise exception 'limite do dia' using errcode = 'P0001'; end if;
    if p_berry not in ('oran', 'pecha', 'rawst', 'sitrus', 'lum') then raise exception 'fruta invalida' using errcode = '22023'; end if;
    update public.pokehub_berry b set qty = b.qty - 1 where b.profile_id = p_profile and b.berry = p_berry and b.qty > 0;
    if not found then raise exception 'sem fruta' using errcode = 'P0001'; end if;
    v_gain := case p_berry when 'lum' then 8 when 'sitrus' then 6 else 4 end;
    update public.pokehub_amie x set snacks_today = x.snacks_today + 1 where x.profile_id = p_profile;
  else
    raise exception 'acao invalida' using errcode = '22023';
  end if;
  update public.pokehub_catches c set friendship = least(255, c.friendship + v_gain) where c.id = p_catch returning c.friendship into v_f;
  update public.pokehub_amie x set last_act = now(), total = x.total + 1, updated_at = now() where x.profile_id = p_profile returning * into r;
  return public.pokehub_amie_json(r) || jsonb_build_object('catch_id', p_catch, 'friendship', v_f, 'gained', v_f - v_before);
end $$;

-- presente da amizade: 1 por dia, de um Pokémon com 2 corações ou mais. reason: null, 'ja_ganhou', 'pouca_amizade'
create or replace function public.pokehub_amie_gift(p_profile uuid, p_secret text, p_catch bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_amie; v_f int; v_hearts int; v_coins int; v_ultra int := 0; v_g jsonb; v_wallet int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select c.friendship into v_f from public.pokehub_catches c where c.id = p_catch and c.profile_id = p_profile;
  if v_f is null then raise exception 'pokemon nao encontrado' using errcode = 'P0002'; end if;
  r := public.pokehub_amie_lock(p_profile);
  if r.gift_day = r.day then return public.pokehub_amie_json(r) || jsonb_build_object('reason', 'ja_ganhou'); end if;
  v_hearts := least(5, v_f / 51);
  if v_hearts < 2 then return public.pokehub_amie_json(r) || jsonb_build_object('reason', 'pouca_amizade'); end if;
  v_coins := 15 * v_hearts;
  v_g := public.pokehub_give(p_profile, 'coins', v_coins);
  if v_hearts >= 5 then v_ultra := 1; v_g := public.pokehub_give(p_profile, 'ultra', 1); end if;
  update public.pokehub_amie x set gift_day = x.day, updated_at = now() where x.profile_id = p_profile returning * into r;
  select w.coins into v_wallet from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_amie_json(r) || jsonb_build_object('reason', null, 'hearts', v_hearts, 'coins_gained', v_coins, 'ultra', v_ultra, 'coins', v_wallet);
end $$;

revoke all on function public.pokehub_amie_state(uuid, text) from public;
revoke all on function public.pokehub_amie_act(uuid, text, bigint, text, int, text) from public;
revoke all on function public.pokehub_amie_gift(uuid, text, bigint) from public;
grant execute on function public.pokehub_amie_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_amie_act(uuid, text, bigint, text, int, text) to anon, authenticated;
grant execute on function public.pokehub_amie_gift(uuid, text, bigint) to anon, authenticated;

notify pgrst, 'reload schema';
