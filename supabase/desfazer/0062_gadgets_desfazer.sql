-- Desfaz a migração 0062 (gadgets de estoque). Devolve as PokéMoedas gastas em gadgets e paga o que passar dos limites antigos
-- (30 bolas, 10 de cada item, 50 doces) pelo preço da loja, para ninguém perder nada.
begin;
CREATE OR REPLACE FUNCTION public.pokehub_give_base(p_profile uuid, p_kind text, p_qty integer, p_strict boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare v_room int; v_give int; v_left int; v_coin int := 0; v_unit int; b public.pokehub_balls; g public.pokehub_bag;
  v_sp int; v_id bigint; v_form text;
  v_starters int[] := array[1,4,7,152,155,158,252,255,258,387,390,393,495,498,501,650,653,656,722,725,728,810,813,816,906,909,912,25,133];
begin
  if p_qty is null or p_qty <= 0 then return jsonb_build_object('kind', p_kind, 'qty', 0); end if;
  if p_kind = 'coins' then
    perform public.pokehub_wallet_lock(p_profile);
    update public.pokehub_wallet x set coins = x.coins + p_qty, earned = x.earned + p_qty, updated_at = now() where x.profile_id = p_profile;
    return jsonb_build_object('kind', 'coins', 'qty', p_qty);
  elsif p_kind = 'diamonds' then
    perform public.pokehub_wallet_lock(p_profile);
    update public.pokehub_wallet x set diamonds = x.diamonds + p_qty, updated_at = now() where x.profile_id = p_profile;
    return jsonb_build_object('kind', 'diamonds', 'qty', p_qty);
  elsif p_kind = 'xp' then
    perform public.pokehub_pass_add_xp(p_profile, p_qty, 'promo');
    return jsonb_build_object('kind', 'xp', 'qty', p_qty);
  elsif p_kind in ('poke', 'great', 'ultra', 'candy') then
    insert into public.pokehub_balls (profile_id) values (p_profile) on conflict (profile_id) do nothing;
    select * into b from public.pokehub_balls x where x.profile_id = p_profile for update;
    if p_kind = 'candy' then v_room := 50 - b.candy; v_unit := 10;
    else
      -- bolas esgotadas com a recarga já vencida contam como 30 Poké Bolas
      if b.balls + b.great + b.ultra = 0 and b.refill_at is not null and b.refill_at <= now() then
        update public.pokehub_balls x set balls = 30, great = 0, ultra = 0, refill_at = null where x.profile_id = p_profile returning * into b;
      end if;
      v_room := 30 - (b.balls + b.great + b.ultra);
      v_unit := case p_kind when 'poke' then 20 when 'great' then 50 else 100 end;
    end if;
    v_give := greatest(0, least(p_qty, v_room)); v_left := p_qty - v_give;
    if v_left > 0 and p_strict then raise exception 'sem espaco' using errcode = 'P0001', hint = greatest(v_room, 0)::text; end if;
    update public.pokehub_balls x set
      balls = x.balls + case when p_kind = 'poke' then v_give else 0 end,
      great = x.great + case when p_kind = 'great' then v_give else 0 end,
      ultra = x.ultra + case when p_kind = 'ultra' then v_give else 0 end,
      candy = x.candy + case when p_kind = 'candy' then v_give else 0 end,
      refill_at = case when p_kind <> 'candy' and v_give > 0 then null else x.refill_at end
    where x.profile_id = p_profile;
  elsif p_kind in ('oran', 'sitrus', 'potion', 'superpotion', 'revive') then
    insert into public.pokehub_bag (profile_id) values (p_profile) on conflict (profile_id) do nothing;
    select * into g from public.pokehub_bag x where x.profile_id = p_profile for update;
    v_room := 10 - case p_kind when 'oran' then g.oran when 'sitrus' then g.sitrus when 'potion' then g.potion when 'superpotion' then g.superpotion else g.revive end;
    v_unit := public.pokehub_item_price(p_kind);
    v_give := greatest(0, least(p_qty, v_room)); v_left := p_qty - v_give;
    if v_left > 0 and p_strict then raise exception 'sem espaco' using errcode = 'P0001', hint = greatest(v_room, 0)::text; end if;
    update public.pokehub_bag x set
      oran = x.oran + case when p_kind = 'oran' then v_give else 0 end,
      sitrus = x.sitrus + case when p_kind = 'sitrus' then v_give else 0 end,
      potion = x.potion + case when p_kind = 'potion' then v_give else 0 end,
      superpotion = x.superpotion + case when p_kind = 'superpotion' then v_give else 0 end,
      revive = x.revive + case when p_kind = 'revive' then v_give else 0 end,
      updated_at = now()
    where x.profile_id = p_profile;
  elsif p_kind = 'shiny' then
    v_sp := v_starters[1 + floor(random() * array_length(v_starters, 1))::int];
    insert into public.pokehub_catches (profile_id, species, shiny, level) values (p_profile, v_sp, true, 10) returning id into v_id;
    return jsonb_build_object('kind', 'shiny', 'qty', 1, 'species', v_sp, 'catch_id', v_id);
  elsif p_kind like 'skin:%' then
    v_form := substr(p_kind, 6);
    select x.species into v_sp from public.pokehub_luxo_item(v_form) x;
    if v_sp is null then raise exception 'roupa invalida' using errcode = '22023'; end if;
    insert into public.pokehub_catches (profile_id, species, shiny, level, form) values (p_profile, v_sp, false, 20, v_form) returning id into v_id;
    return jsonb_build_object('kind', 'skin', 'form', v_form, 'qty', 1, 'species', v_sp, 'catch_id', v_id);
  else
    raise exception 'premio invalido' using errcode = '22023';
  end if;
  if v_left > 0 then
    v_coin := v_left * v_unit;
    perform public.pokehub_wallet_lock(p_profile);
    update public.pokehub_wallet x set coins = x.coins + v_coin, earned = x.earned + v_coin, updated_at = now() where x.profile_id = p_profile;
  end if;
  return jsonb_build_object('kind', p_kind, 'qty', v_give, 'coins', v_coin);
end $$;

CREATE OR REPLACE FUNCTION public.pokehub_market_buy(p_profile uuid, p_secret text, p_ball text, p_qty integer)
 RETURNS TABLE(coins integer, balls integer, great integer, ultra integer, refill_at timestamp with time zone, server_now timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
#variable_conflict use_column
declare
  w public.pokehub_wallet; v_b int; v_g int; v_u int; v_r timestamptz; v_price int; v_cost int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  v_price := case p_ball when 'poke' then 20 when 'great' then 50 when 'ultra' then 100 else null end;
  if v_price is null then raise exception 'bola invalida' using errcode = '22023'; end if;
  if p_qty is null or p_qty < 1 or p_qty > 30 then raise exception 'quantidade invalida' using errcode = '22023'; end if;

  insert into public.pokehub_balls as b (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select b.balls, b.great, b.ultra, b.refill_at into v_b, v_g, v_u, v_r from public.pokehub_balls b where b.profile_id = p_profile for update;
  if v_b + v_g + v_u = 0 and v_r is not null and v_r <= now() then v_b := 30; v_g := 0; v_u := 0; v_r := null; end if;
  if v_b + v_g + v_u + p_qty > 30 then raise exception 'bolsa cheia' using errcode = 'P0001', hint = (30 - v_b - v_g - v_u)::text; end if;

  w := public.pokehub_wallet_lock(p_profile);
  v_cost := v_price * p_qty;
  if w.coins < v_cost then raise exception 'moedas insuficientes' using errcode = 'P0001', hint = w.coins::text; end if;

  if p_ball = 'poke' then v_b := v_b + p_qty; elsif p_ball = 'great' then v_g := v_g + p_qty; else v_u := v_u + p_qty; end if;
  update public.pokehub_balls b set balls = v_b, great = v_g, ultra = v_u, refill_at = null where b.profile_id = p_profile;
  update public.pokehub_wallet x set coins = x.coins - v_cost, spent = x.spent + v_cost, updated_at = now()
  where x.profile_id = p_profile returning x.coins into w.coins;
  return query select w.coins, v_b, v_g, v_u, null::timestamptz, now();
end $$;

CREATE OR REPLACE FUNCTION public.pokehub_market_candy(p_profile uuid, p_secret text, p_qty integer)
 RETURNS TABLE(coins integer, candy integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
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

CREATE OR REPLACE FUNCTION public.pokehub_market_item(p_profile uuid, p_secret text, p_item text, p_qty integer)
 RETURNS TABLE(coins integer, oran integer, sitrus integer, potion integer, superpotion integer, revive integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare w public.pokehub_wallet; g public.pokehub_bag; v_price int; v_cost int; v_have int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  v_price := public.pokehub_item_price(p_item);
  if v_price is null then raise exception 'item invalido' using errcode = '22023'; end if;
  if p_qty is null or p_qty < 1 or p_qty > 10 then raise exception 'quantidade invalida' using errcode = '22023'; end if;
  g := public.pokehub_bag_lock(p_profile);
  v_have := public.pokehub_bag_qty(g, p_item);
  if v_have + p_qty > 10 then raise exception 'bolsa cheia' using errcode = 'P0001', hint = (10 - v_have)::text; end if;
  w := public.pokehub_wallet_lock(p_profile);
  v_cost := v_price * p_qty;
  if w.coins < v_cost then raise exception 'moedas insuficientes' using errcode = 'P0001', hint = w.coins::text; end if;
  g := public.pokehub_bag_add(p_profile, p_item, p_qty);
  update public.pokehub_wallet x set coins = x.coins - v_cost, spent = x.spent + v_cost, updated_at = now()
  where x.profile_id = p_profile returning x.coins into w.coins;
  return query select w.coins, g.oran, g.sitrus, g.potion, g.superpotion, g.revive;
end $$;

CREATE OR REPLACE FUNCTION public.pokehub_safari_encounter(p_profile uuid, p_secret text)
 RETURNS TABLE(species integer, shiny boolean, item text, balls integer, great integer, ultra integer, candy integer, refill_at timestamp with time zone, server_now timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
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

CREATE OR REPLACE FUNCTION public.pokehub_safari_catch_base(p_profile uuid, p_secret text, p_ball text DEFAULT 'poke'::text, p_quality integer DEFAULT 0)
 RETURNS TABLE(species integer, shiny boolean, caught boolean, shakes integer, fled boolean, balls integer, great integer, ultra integer, refill_at timestamp with time zone, catch_id bigint, is_new boolean, used text, server_now timestamp with time zone, drop text, candy integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
#variable_conflict use_column
declare
  e public.pokehub_encounter; v_b int; v_g int; v_u int; v_r timestamptz; v_ball text := coalesce(p_ball, 'poke');
  v_q int := least(2, greatest(0, coalesce(p_quality, 0))); v_p double precision; v_ok boolean; v_shk int; v_run boolean := false;
  v_id bigint := null; v_new boolean := false; v_cnt int; v_drop text := null; v_roll double precision; v_c int; v_bag public.pokehub_bag;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if v_ball not in ('poke', 'great', 'ultra') then v_ball := 'poke'; end if;
  select * into e from public.pokehub_encounter x where x.profile_id = p_profile for update;
  if e.species is null or e.started_at <= now() - interval '30 minutes' then raise exception 'sem encontro' using errcode = 'P0001'; end if;
  select b.balls, b.great, b.ultra, b.refill_at, b.candy into v_b, v_g, v_u, v_r, v_c from public.pokehub_balls b where b.profile_id = p_profile for update;
  if v_b + v_g + v_u = 0 and v_r is not null and v_r <= now() then v_b := 30; v_g := 0; v_u := 0; v_r := null; end if;
  if v_b + v_g + v_u <= 0 then raise exception 'sem bolas' using errcode = 'P0001'; end if;
  if (v_ball = 'poke' and v_b = 0) or (v_ball = 'great' and v_g = 0) or (v_ball = 'ultra' and v_u = 0) then
    v_ball := case when v_b > 0 then 'poke' when v_g > 0 then 'great' else 'ultra' end;
  end if;

  v_p := 1.35 * (0.04 + 0.21 * e.capture_rate / 255.0)
       * case v_ball when 'great' then 1.5 when 'ultra' then 2.0 else 1.0 end
       * case e.candy when 1 then 1.3 when 2 then 1.6 when 3 then 2.0 else 1.0 end
       * case v_q when 1 then 1.1 when 2 then 1.2 else 1.0 end;
  -- brilhante: sempre fica na bola
  v_ok := e.shiny or random() < least(0.95, v_p);
  v_shk := case when v_ok then 3 else floor(random() * 3)::int end;
  if not v_ok then
    v_run := random() < (0.05 + 0.10 * (1 - e.capture_rate / 255.0)) * (1 - 0.2 * e.candy);
  end if;

  if v_ball = 'poke' then v_b := v_b - 1; elsif v_ball = 'great' then v_g := v_g - 1; else v_u := v_u - 1; end if;
  if v_b + v_g + v_u = 0 then v_r := now() + interval '12 hours'; end if;

  -- drop: o Pokémon capturado estava segurando um item
  if v_ok and (e.shiny or random() < 0.30) then
    v_roll := random();
    v_drop := case when v_roll < 0.25 then 'oran' when v_roll < 0.45 then 'potion' when v_roll < 0.60 then 'sitrus'
                   when v_roll < 0.75 then 'candy' when v_roll < 0.85 then 'superpotion' when v_roll < 0.92 then 'great'
                   when v_roll < 0.97 then 'revive' else 'ultra' end;
    if v_drop = 'candy' then
      if v_c + 2 <= 50 then v_c := v_c + 2; else v_drop := null; end if;
    elsif v_drop in ('great', 'ultra') then
      if v_b + v_g + v_u < 30 then
        if v_drop = 'great' then v_g := v_g + 1; else v_u := v_u + 1; end if; v_r := null;
      else v_drop := null; end if;
    else
      v_bag := public.pokehub_bag_lock(p_profile);
      if public.pokehub_bag_qty(v_bag, v_drop) < 10 then perform public.pokehub_bag_add(p_profile, v_drop, 1);
      else v_drop := null; end if;
    end if;
  end if;

  update public.pokehub_balls b set balls = v_b, great = v_g, ultra = v_u, refill_at = v_r, candy = v_c,
    items = b.items + case when v_drop is null then 0 else 1 end
  where b.profile_id = p_profile;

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

  return query select e.species, e.shiny, v_ok, v_shk, v_run, v_b, v_g, v_u, v_r, v_id, v_new, v_ball, now(), v_drop, v_c;
end $$;

CREATE OR REPLACE FUNCTION public.pokehub_safari_throw(p_profile uuid, p_secret text, p_ball text DEFAULT 'poke'::text)
 RETURNS TABLE(species integer, shiny boolean, caught boolean, shakes integer, balls integer, great integer, ultra integer, refill_at timestamp with time zone, catch_id bigint, is_new boolean, item text, used text, server_now timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
#variable_conflict use_column
declare
  v_b int; v_g int; v_u int; v_r timestamptz; v_pick double precision := random();
  v_ball text := coalesce(p_ball, 'poke'); v_item text := null; v_roll double precision; v_bag public.pokehub_bag;
  v_sp int; v_cr int; v_sh boolean; v_ok boolean; v_shk int; v_id bigint := null; v_new boolean := false; v_cnt int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if v_ball not in ('poke', 'great', 'ultra') then v_ball := 'poke'; end if;
  insert into public.pokehub_balls as b (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select b.balls, b.great, b.ultra, b.refill_at into v_b, v_g, v_u, v_r from public.pokehub_balls b where b.profile_id = p_profile for update;
  if v_b + v_g + v_u = 0 and v_r is not null and v_r <= now() then v_b := 30; v_g := 0; v_u := 0; v_r := null; end if;
  if v_b + v_g + v_u <= 0 then
    return query select null::int, false, false, 0, 0, 0, 0, v_r, null::bigint, false, null::text, null::text, now(); return;
  end if;

  -- se a bola escolhida acabou, usa a que tiver (Poké, depois Great, depois Ultra)
  if (v_ball = 'poke' and v_b = 0) or (v_ball = 'great' and v_g = 0) or (v_ball = 'ultra' and v_u = 0) then
    v_ball := case when v_b > 0 then 'poke' when v_g > 0 then 'great' else 'ultra' end;
  end if;

  -- bola na moita: só com espaço na bolsa (menos de 30 no total)
  if v_b + v_g + v_u < 30 and random() < 0.24 then
    v_roll := random();
    v_item := case when v_roll < 0.70 then 'poke' when v_roll < 0.92 then 'great' else 'ultra' end;
    if v_item = 'poke' then v_b := v_b + 1; elsif v_item = 'great' then v_g := v_g + 1; else v_u := v_u + 1; end if;
    update public.pokehub_balls b set balls = v_b, great = v_g, ultra = v_u, refill_at = null,
      throws = b.throws + 1, items = b.items + 1 where b.profile_id = p_profile;
    return query select null::int, false, false, 0, v_b, v_g, v_u, null::timestamptz, null::bigint, false, v_item, null::text, now();
    return;
  end if;

  -- item de batalha na moita (12%), se ainda cabe aquele item (máx. 10)
  if random() < 0.12 then
    v_roll := random();
    v_item := case when v_roll < 0.35 then 'oran' when v_roll < 0.55 then 'sitrus' when v_roll < 0.80 then 'potion'
                   when v_roll < 0.93 then 'superpotion' else 'revive' end;
    v_bag := public.pokehub_bag_lock(p_profile);
    if public.pokehub_bag_qty(v_bag, v_item) < 10 then
      perform public.pokehub_bag_add(p_profile, v_item, 1);
      update public.pokehub_bag x set found = x.found + 1 where x.profile_id = p_profile;
      update public.pokehub_balls b set throws = b.throws + 1, items = b.items + 1 where b.profile_id = p_profile;
      return query select null::int, false, false, 0, v_b, v_g, v_u, v_r, null::bigint, false, v_item, null::text, now();
      return;
    end if;
    v_item := null;
  end if;

  -- Pokémon comuns aparecem mais (peso = taxa de captura + 15)
  select s.id, s.capture_rate into v_sp, v_cr from (
    select x.id, x.capture_rate, sum(x.capture_rate + 15) over (order by x.id) as cum, sum(x.capture_rate + 15) over () as tot
    from public.pokehub_species x) s
  where s.cum >= v_pick * s.tot order by s.cum limit 1;

  v_sh := random() < 1.0 / 256;                                -- brilhante: 1 em 256
  -- Poké Ball: de 5,4% (lendários) a 33,75% (comuns); Great x1,5; Ultra x2
  v_ok := random() < 1.35 * (0.04 + 0.21 * v_cr / 255.0) * case v_ball when 'great' then 1.5 when 'ultra' then 2.0 else 1.0 end;
  v_shk := case when v_ok then 3 else floor(random() * 3)::int end;

  if v_ball = 'poke' then v_b := v_b - 1; elsif v_ball = 'great' then v_g := v_g - 1; else v_u := v_u - 1; end if;
  if v_b + v_g + v_u = 0 then v_r := now() + interval '12 hours'; end if;
  update public.pokehub_balls b set balls = v_b, great = v_g, ultra = v_u, refill_at = v_r, throws = b.throws + 1 where b.profile_id = p_profile;

  if v_ok then
    v_new := not exists (select 1 from public.pokehub_catches c where c.profile_id = p_profile and c.species = v_sp);
    insert into public.pokehub_catches (profile_id, species, shiny) values (p_profile, v_sp, v_sh) returning id into v_id;
  end if;

  select count(distinct c.species) into v_cnt from public.pokehub_catches c where c.profile_id = p_profile;
  insert into public.pokehub_scores as sc (profile_id, game, best, plays, updated_at)
  values (p_profile, 'safari', v_cnt, 1, now())
  on conflict (profile_id, game) do update
    set best = greatest(sc.best, excluded.best), plays = sc.plays + 1,
        updated_at = case when excluded.best > sc.best then now() else sc.updated_at end;

  return query select v_sp, v_sh, v_ok, v_shk, v_b, v_g, v_u, v_r, v_id, v_new, null::text, v_ball, now();
end $$;

do $$
declare s record; b public.pokehub_balls; g public.pokehub_bag; v_over int; v_x int; v_pay int;
begin
  for s in select * from public.pokehub_storage loop
    v_pay := s.spent;
    select * into b from public.pokehub_balls x where x.profile_id = s.profile_id for update;
    if found then
      v_over := greatest(0, b.balls + b.great + b.ultra - 30);
      v_x := least(v_over, b.balls); b.balls := b.balls - v_x; v_over := v_over - v_x; v_pay := v_pay + v_x * 20;
      v_x := least(v_over, b.great); b.great := b.great - v_x; v_over := v_over - v_x; v_pay := v_pay + v_x * 50;
      b.ultra := b.ultra - v_over; v_pay := v_pay + v_over * 100 + greatest(0, b.candy - 50) * 10;
      update public.pokehub_balls x set balls = b.balls, great = b.great, ultra = b.ultra, candy = least(50, b.candy) where x.profile_id = s.profile_id;
    end if;
    select * into g from public.pokehub_bag x where x.profile_id = s.profile_id for update;
    if found then
      v_pay := v_pay + greatest(0, g.oran - 10) * 20 + greatest(0, g.sitrus - 10) * 40 + greatest(0, g.potion - 10) * 40
        + greatest(0, g.superpotion - 10) * 80 + greatest(0, g.revive - 10) * 150;
      update public.pokehub_bag x set oran = least(10, g.oran), sitrus = least(10, g.sitrus), potion = least(10, g.potion),
        superpotion = least(10, g.superpotion), revive = least(10, g.revive) where x.profile_id = s.profile_id;
    end if;
    update public.pokehub_wallet x set coins = x.coins + v_pay where x.profile_id = s.profile_id;
  end loop;
end $$;
alter table public.pokehub_balls drop constraint if exists pokehub_balls_balls_check;
alter table public.pokehub_balls add constraint pokehub_balls_balls_check check (balls >= 0 and balls <= 30);
alter table public.pokehub_balls drop constraint if exists pokehub_balls_total_check;
alter table public.pokehub_balls add constraint pokehub_balls_total_check check (balls + great + ultra >= 0 and balls + great + ultra <= 30);
alter table public.pokehub_balls drop constraint if exists pokehub_balls_candy_check;
alter table public.pokehub_balls add constraint pokehub_balls_candy_check check (candy >= 0 and candy <= 50);
alter table public.pokehub_bag drop constraint if exists pokehub_bag_oran_check;
alter table public.pokehub_bag add constraint pokehub_bag_oran_check check (oran >= 0 and oran <= 10);
alter table public.pokehub_bag drop constraint if exists pokehub_bag_sitrus_check;
alter table public.pokehub_bag add constraint pokehub_bag_sitrus_check check (sitrus >= 0 and sitrus <= 10);
alter table public.pokehub_bag drop constraint if exists pokehub_bag_potion_check;
alter table public.pokehub_bag add constraint pokehub_bag_potion_check check (potion >= 0 and potion <= 10);
alter table public.pokehub_bag drop constraint if exists pokehub_bag_superpotion_check;
alter table public.pokehub_bag add constraint pokehub_bag_superpotion_check check (superpotion >= 0 and superpotion <= 10);
alter table public.pokehub_bag drop constraint if exists pokehub_bag_revive_check;
alter table public.pokehub_bag add constraint pokehub_bag_revive_check check (revive >= 0 and revive <= 10);
drop function if exists public.pokehub_storage_buy(uuid, text, text, int);
drop function if exists public.pokehub_storage_state(uuid, text);
drop function if exists public.pokehub_storage_json(uuid);
drop function if exists public.pokehub_storage_cap(uuid, text);
drop function if exists public.pokehub_storage_info(text);
drop table if exists public.pokehub_storage;
commit;
notify pgrst, 'reload schema';
