-- POKE HUB: Captura em "batalha" (dezembro de 2026)
-- Rode no SQL Editor depois do 0015. Pode ser rodado de novo sem problema.
--
-- Novo fluxo da Captura:
--   1) A moita balança e o jogador lança a bola nela: pokehub_safari_encounter.
--      * A moita pode esconder uma bola ou um item de batalha (mesmas regras do 0005 e do 0008) ou,
--        agora, Doces (8%: +3 doces, se couberem). Nesses casos a bola lançada volta para a bolsa.
--      * Se for Pokémon, o banco sorteia a espécie e o brilho (mesmo sorteio de antes) e abre um encontro.
--        A bola lançada na moita não é gasta: ela só "acorda" o Pokémon. Conta 1 passo do ovo (throws + 1).
--      * Só dá para abrir encontro com pelo menos 1 bola. Entre um lançamento na moita e outro, 2 s;
--        no máximo 300 moitas por dia (meia-noite de Brasília), para ninguém sortear sem parar atrás de brilhante.
--   2) Na tela de captura:
--      * pokehub_safari_candy: dá 1 Doce (até 3 por Pokémon). Cada doce deixa o Pokémon mais feliz:
--        chance de captura x1,3 / x1,6 / x2 e menos chance de ele fugir.
--      * pokehub_safari_catch(p_ball, p_quality): gasta 1 bola. Chance de ficar na bola = regra do 0003
--        (1,35 x (4% + 21% x taxa/255)) x bola (Great 1,5, Ultra 2) x felicidade x arremesso
--        (p_quality 0 = Bom x1, 1 = Ótimo x1,1, 2 = Excelente x1,2), no máximo 95%.
--        Se escapar, ele pode fugir: (5% + 10% x (1 - taxa/255)) x (1 - 20% por doce).
--      * pokehub_safari_flee: o jogador foge e o encontro fecha.
--   Doces: todo treinador começa com 10, no máximo 50. Market vende por 10 PokéMoedas cada
--   (pokehub_market_candy). Capturar paga moedas pelo gatilho do 0006, como sempre.
--   pokehub_safari_throw (captura de um lançamento só) continua existindo para versões antigas do site.

-- 1) doces na bolsa de captura -------------------------------------------------------------------
alter table public.pokehub_balls add column if not exists candy int not null default 10;
alter table public.pokehub_balls drop constraint if exists pokehub_balls_candy_check;
alter table public.pokehub_balls add constraint pokehub_balls_candy_check check (candy between 0 and 50);

-- 2) encontro aberto (um por treinador; ninguém lê direto) -----------------------------------------
create table if not exists public.pokehub_encounter (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  species int,                       -- null = nenhum encontro aberto
  shiny boolean not null default false,
  capture_rate int not null default 45,
  candy int not null default 0,      -- doces dados a este Pokémon (0..3)
  throws int not null default 0,     -- bolas lançadas neste encontro
  started_at timestamptz,
  last_bush timestamptz,
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  bushes_today int not null default 0,
  encounters int not null default 0,
  fled int not null default 0
);
alter table public.pokehub_encounter enable row level security;
revoke all on public.pokehub_encounter from anon, authenticated;

-- 3) estado da bolsa de captura (agora com doces e o encontro aberto) ------------------------------
drop function if exists public.pokehub_safari_state(uuid, text);
create function public.pokehub_safari_state(p_profile uuid, p_secret text)
returns table (balls int, great int, ultra int, refill_at timestamptz, server_now timestamptz,
               candy int, enc_species int, enc_shiny boolean, enc_candy int)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_b int; v_g int; v_u int; v_r timestamptz; v_c int; e public.pokehub_encounter;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  insert into public.pokehub_balls as b (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select b.balls, b.great, b.ultra, b.refill_at, b.candy into v_b, v_g, v_u, v_r, v_c from public.pokehub_balls b where b.profile_id = p_profile;
  if v_b + v_g + v_u = 0 and v_r is not null and v_r <= now() then
    update public.pokehub_balls b set balls = 30, great = 0, ultra = 0, refill_at = null where b.profile_id = p_profile;
    v_b := 30; v_g := 0; v_u := 0; v_r := null;
  end if;
  select * into e from public.pokehub_encounter x where x.profile_id = p_profile and x.species is not null
    and x.started_at > now() - interval '30 minutes';
  return query select v_b, v_g, v_u, v_r, now(), v_c, e.species, coalesce(e.shiny, false), coalesce(e.candy, 0);
end $$;

-- 4) lançar a bola na moita que balançou -----------------------------------------------------------
drop function if exists public.pokehub_safari_encounter(uuid, text);
create function public.pokehub_safari_encounter(p_profile uuid, p_secret text)
returns table (species int, shiny boolean, item text, balls int, great int, ultra int, candy int,
               refill_at timestamptz, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_b int; v_g int; v_u int; v_r timestamptz; v_c int; v_item text; v_roll double precision; v_bag public.pokehub_bag;
  v_sp int; v_cr int; v_sh boolean; v_pick double precision := random(); e public.pokehub_encounter;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  insert into public.pokehub_balls as b (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select b.balls, b.great, b.ultra, b.refill_at, b.candy into v_b, v_g, v_u, v_r, v_c
    from public.pokehub_balls b where b.profile_id = p_profile for update;
  if v_b + v_g + v_u = 0 and v_r is not null and v_r <= now() then
    v_b := 30; v_g := 0; v_u := 0; v_r := null;
    update public.pokehub_balls b set balls = 30, great = 0, ultra = 0, refill_at = null where b.profile_id = p_profile;
  end if;
  if v_b + v_g + v_u <= 0 then
    return query select null::int, false, null::text, 0, 0, 0, v_c, v_r, now(); return;
  end if;

  insert into public.pokehub_encounter (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into e from public.pokehub_encounter x where x.profile_id = p_profile for update;
  if e.day <> v_today then e.bushes_today := 0; end if;
  if e.last_bush is not null and e.last_bush > now() - interval '2 seconds' then
    raise exception 'calma' using errcode = 'P0001';
  end if;
  if e.bushes_today >= 300 then raise exception 'limite' using errcode = 'P0001'; end if;
  update public.pokehub_encounter x set day = v_today, bushes_today = e.bushes_today + 1, last_bush = now(),
    fled = x.fled + case when x.species is not null then 1 else 0 end, species = null, candy = 0, throws = 0
  where x.profile_id = p_profile;
  -- cada lançamento na moita é um passo do ovo (gatilho do 0011)
  update public.pokehub_balls b set throws = b.throws + 1 where b.profile_id = p_profile;

  -- bola na moita (0005): só com espaço na bolsa
  if v_b + v_g + v_u < 30 and random() < 0.24 then
    v_roll := random();
    v_item := case when v_roll < 0.70 then 'poke' when v_roll < 0.92 then 'great' else 'ultra' end;
    if v_item = 'poke' then v_b := v_b + 1; elsif v_item = 'great' then v_g := v_g + 1; else v_u := v_u + 1; end if;
    update public.pokehub_balls b set balls = v_b, great = v_g, ultra = v_u, refill_at = null, items = b.items + 1
    where b.profile_id = p_profile;
    return query select null::int, false, v_item, v_b, v_g, v_u, v_c, null::timestamptz, now(); return;
  end if;

  -- item de batalha na moita (0008), se ainda cabe aquele item (máx. 10)
  if random() < 0.12 then
    v_roll := random();
    v_item := case when v_roll < 0.35 then 'oran' when v_roll < 0.55 then 'sitrus' when v_roll < 0.80 then 'potion'
                   when v_roll < 0.93 then 'superpotion' else 'revive' end;
    v_bag := public.pokehub_bag_lock(p_profile);
    if public.pokehub_bag_qty(v_bag, v_item) < 10 then
      perform public.pokehub_bag_add(p_profile, v_item, 1);
      update public.pokehub_bag x set found = x.found + 1 where x.profile_id = p_profile;
      update public.pokehub_balls b set items = b.items + 1 where b.profile_id = p_profile;
      return query select null::int, false, v_item, v_b, v_g, v_u, v_c, v_r, now(); return;
    end if;
    v_item := null;
  end if;

  -- doces na moita (8%): +3, até 50
  if v_c <= 47 and random() < 0.08 then
    v_c := v_c + 3;
    update public.pokehub_balls b set candy = v_c, items = b.items + 1 where b.profile_id = p_profile;
    return query select null::int, false, 'candy'::text, v_b, v_g, v_u, v_c, v_r, now(); return;
  end if;

  -- Pokémon: comuns aparecem mais (peso = taxa de captura + 15), brilhante 1 em 256
  select s.id, s.capture_rate into v_sp, v_cr from (
    select x.id, x.capture_rate, sum(x.capture_rate + 15) over (order by x.id) as cum, sum(x.capture_rate + 15) over () as tot
    from public.pokehub_species x) s
  where s.cum >= v_pick * s.tot order by s.cum limit 1;
  v_sh := random() < 1.0 / 256;
  update public.pokehub_encounter x set species = v_sp, shiny = v_sh, capture_rate = v_cr, candy = 0, throws = 0,
    started_at = now(), encounters = x.encounters + 1
  where x.profile_id = p_profile;
  return query select v_sp, v_sh, null::text, v_b, v_g, v_u, v_c, v_r, now();
end $$;

-- 5) dar um doce ao Pokémon do encontro -----------------------------------------------------------
drop function if exists public.pokehub_safari_candy(uuid, text);
create function public.pokehub_safari_candy(p_profile uuid, p_secret text)
returns table (candy int, given int)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare e public.pokehub_encounter; v_c int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into e from public.pokehub_encounter x where x.profile_id = p_profile for update;
  if e.species is null or e.started_at <= now() - interval '30 minutes' then raise exception 'sem encontro' using errcode = 'P0001'; end if;
  if e.candy >= 3 then raise exception 'satisfeito' using errcode = 'P0001'; end if;
  select b.candy into v_c from public.pokehub_balls b where b.profile_id = p_profile for update;
  if coalesce(v_c, 0) < 1 then raise exception 'sem doce' using errcode = 'P0001'; end if;
  update public.pokehub_balls b set candy = b.candy - 1 where b.profile_id = p_profile returning b.candy into v_c;
  update public.pokehub_encounter x set candy = x.candy + 1 where x.profile_id = p_profile;
  return query select v_c, e.candy + 1;
end $$;

-- 6) lançar a bola no Pokémon do encontro ---------------------------------------------------------
drop function if exists public.pokehub_safari_catch(uuid, text, text, int);
create function public.pokehub_safari_catch(p_profile uuid, p_secret text, p_ball text default 'poke', p_quality int default 0)
returns table (species int, shiny boolean, caught boolean, shakes int, fled boolean, balls int, great int, ultra int,
               refill_at timestamptz, catch_id bigint, is_new boolean, used text, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  e public.pokehub_encounter; v_b int; v_g int; v_u int; v_r timestamptz; v_ball text := coalesce(p_ball, 'poke');
  v_q int := least(2, greatest(0, coalesce(p_quality, 0))); v_p double precision; v_ok boolean; v_shk int; v_run boolean := false;
  v_id bigint := null; v_new boolean := false; v_cnt int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if v_ball not in ('poke', 'great', 'ultra') then v_ball := 'poke'; end if;
  select * into e from public.pokehub_encounter x where x.profile_id = p_profile for update;
  if e.species is null or e.started_at <= now() - interval '30 minutes' then raise exception 'sem encontro' using errcode = 'P0001'; end if;
  select b.balls, b.great, b.ultra, b.refill_at into v_b, v_g, v_u, v_r from public.pokehub_balls b where b.profile_id = p_profile for update;
  if v_b + v_g + v_u = 0 and v_r is not null and v_r <= now() then v_b := 30; v_g := 0; v_u := 0; v_r := null; end if;
  if v_b + v_g + v_u <= 0 then raise exception 'sem bolas' using errcode = 'P0001'; end if;
  if (v_ball = 'poke' and v_b = 0) or (v_ball = 'great' and v_g = 0) or (v_ball = 'ultra' and v_u = 0) then
    v_ball := case when v_b > 0 then 'poke' when v_g > 0 then 'great' else 'ultra' end;
  end if;

  v_p := 1.35 * (0.04 + 0.21 * e.capture_rate / 255.0)
       * case v_ball when 'great' then 1.5 when 'ultra' then 2.0 else 1.0 end
       * case e.candy when 1 then 1.3 when 2 then 1.6 when 3 then 2.0 else 1.0 end
       * case v_q when 1 then 1.1 when 2 then 1.2 else 1.0 end;
  v_ok := random() < least(0.95, v_p);
  v_shk := case when v_ok then 3 else floor(random() * 3)::int end;
  if not v_ok then
    v_run := random() < (0.05 + 0.10 * (1 - e.capture_rate / 255.0)) * (1 - 0.2 * e.candy);
  end if;

  if v_ball = 'poke' then v_b := v_b - 1; elsif v_ball = 'great' then v_g := v_g - 1; else v_u := v_u - 1; end if;
  if v_b + v_g + v_u = 0 then v_r := now() + interval '12 hours'; end if;
  update public.pokehub_balls b set balls = v_b, great = v_g, ultra = v_u, refill_at = v_r where b.profile_id = p_profile;

  if v_ok or v_run then
    update public.pokehub_encounter x set species = null, throws = x.throws + 1, fled = x.fled + case when v_run then 1 else 0 end
    where x.profile_id = p_profile;
  else
    update public.pokehub_encounter x set throws = x.throws + 1 where x.profile_id = p_profile;
  end if;

  if v_ok then
    v_new := not exists (select 1 from public.pokehub_catches c where c.profile_id = p_profile and c.species = e.species);
    insert into public.pokehub_catches (profile_id, species, shiny) values (p_profile, e.species, e.shiny) returning id into v_id;
  end if;

  select count(distinct c.species) into v_cnt from public.pokehub_catches c where c.profile_id = p_profile;
  insert into public.pokehub_scores as sc (profile_id, game, best, plays, updated_at)
  values (p_profile, 'safari', v_cnt, 1, now())
  on conflict (profile_id, game) do update
    set best = greatest(sc.best, excluded.best), plays = sc.plays + 1,
        updated_at = case when excluded.best > sc.best then now() else sc.updated_at end;

  return query select e.species, e.shiny, v_ok, v_shk, v_run, v_b, v_g, v_u, v_r, v_id, v_new, v_ball, now();
end $$;

-- 7) fugir do encontro ----------------------------------------------------------------------------
drop function if exists public.pokehub_safari_flee(uuid, text);
create function public.pokehub_safari_flee(p_profile uuid, p_secret text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  update public.pokehub_encounter x set species = null, candy = 0, throws = 0
  where x.profile_id = p_profile and x.species is not null;
end $$;

-- 8) Market: comprar doces (10 PokéMoedas cada, até 50 na bolsa) ----------------------------------
drop function if exists public.pokehub_market_candy(uuid, text, int);
create function public.pokehub_market_candy(p_profile uuid, p_secret text, p_qty int)
returns table (coins int, candy int)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare w public.pokehub_wallet; v_c int; v_cost int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_qty is null or p_qty < 1 or p_qty > 50 then raise exception 'quantidade invalida' using errcode = '22023'; end if;
  insert into public.pokehub_balls as b (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select b.candy into v_c from public.pokehub_balls b where b.profile_id = p_profile for update;
  if v_c + p_qty > 50 then raise exception 'bolsa cheia' using errcode = 'P0001', hint = (50 - v_c)::text; end if;
  w := public.pokehub_wallet_lock(p_profile);
  v_cost := 10 * p_qty;
  if w.coins < v_cost then raise exception 'moedas insuficientes' using errcode = 'P0001', hint = w.coins::text; end if;
  update public.pokehub_balls b set candy = b.candy + p_qty where b.profile_id = p_profile returning b.candy into v_c;
  update public.pokehub_wallet x set coins = x.coins - v_cost, spent = x.spent + v_cost, updated_at = now()
  where x.profile_id = p_profile returning x.coins into w.coins;
  return query select w.coins, v_c;
end $$;

revoke all on function public.pokehub_safari_state(uuid, text) from public;
revoke all on function public.pokehub_safari_encounter(uuid, text) from public;
revoke all on function public.pokehub_safari_candy(uuid, text) from public;
revoke all on function public.pokehub_safari_catch(uuid, text, text, int) from public;
revoke all on function public.pokehub_safari_flee(uuid, text) from public;
revoke all on function public.pokehub_market_candy(uuid, text, int) from public;
grant execute on function public.pokehub_safari_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_safari_encounter(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_safari_candy(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_safari_catch(uuid, text, text, int) to anon, authenticated;
grant execute on function public.pokehub_safari_flee(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_market_candy(uuid, text, int) to anon, authenticated;

notify pgrst, 'reload schema';
