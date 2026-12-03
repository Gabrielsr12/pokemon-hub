-- POKE HUB: Bolsa (Bag) com itens de batalha: Berries, Potions e Revive
-- Rode no SQL Editor depois do 0007. Pode ser rodado de novo sem problema.
--
-- Itens (tudo guardado e controlado aqui no banco; o navegador só mostra):
--   oran         Oran Berry     cura 30 PS               20 PokéMoedas
--   sitrus       Sitrus Berry   cura 1/4 dos PS máximos  40 PokéMoedas
--   potion       Potion         cura 50 PS               40 PokéMoedas
--   superpotion  Super Potion   cura 100 PS              80 PokéMoedas
--   revive       Revive         revive com metade dos PS 150 PokéMoedas
--   No máximo 10 de cada item na bolsa. Todo treinador ganha 3 Oran Berries e 1 Potion de presente.
--
-- Onde conseguir:
--   * Market: pokehub_market_item (paga com PokéMoedas).
--   * Captura: além das bolas (regra do 0005, sem mudança), 12% das outras moitas escondem
--     um item de batalha: Oran 35%, Sitrus 20%, Potion 25%, Super Potion 13%, Revive 7%.
--     Como nas bolas, a bola lançada volta para a bolsa. Se aquele item já está com 10,
--     a moita traz um Pokémon.
--   * Batalha de cartas: usar um item gasta o turno (pokehub_bag_use tira 1 da bolsa).

-- 1) bolsa de itens (ninguém lê nem escreve direto: só pelas funções abaixo)
create table if not exists public.pokehub_bag (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  oran int not null default 3 check (oran between 0 and 10),
  sitrus int not null default 0 check (sitrus between 0 and 10),
  potion int not null default 1 check (potion between 0 and 10),
  superpotion int not null default 0 check (superpotion between 0 and 10),
  revive int not null default 0 check (revive between 0 and 10),
  found int not null default 0,
  used int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_bag enable row level security;
revoke all on public.pokehub_bag from anon, authenticated;

-- 2) uso interno: preço de cada item (null = item que não existe)
create or replace function public.pokehub_item_price(p_item text)
returns int language sql immutable set search_path = '' as $$
  select case p_item when 'oran' then 20 when 'sitrus' then 40 when 'potion' then 40
                     when 'superpotion' then 80 when 'revive' then 150 else null end;
$$;
revoke all on function public.pokehub_item_price(text) from public, anon, authenticated;

-- 3) uso interno: cria a bolsa se faltar e trava a linha
create or replace function public.pokehub_bag_lock(p_profile uuid)
returns public.pokehub_bag
language plpgsql security definer set search_path = '' as $$
declare g public.pokehub_bag;
begin
  insert into public.pokehub_bag (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into g from public.pokehub_bag where profile_id = p_profile for update;
  return g;
end $$;
revoke all on function public.pokehub_bag_lock(uuid) from public, anon, authenticated;

-- 4) uso interno: soma (ou tira) itens, respeitando 0..10
create or replace function public.pokehub_bag_add(p_profile uuid, p_item text, p_qty int)
returns public.pokehub_bag
language plpgsql security definer set search_path = '' as $$
declare g public.pokehub_bag;
begin
  perform public.pokehub_bag_lock(p_profile);
  update public.pokehub_bag b set
    oran        = b.oran        + case when p_item = 'oran'        then p_qty else 0 end,
    sitrus      = b.sitrus      + case when p_item = 'sitrus'      then p_qty else 0 end,
    potion      = b.potion      + case when p_item = 'potion'      then p_qty else 0 end,
    superpotion = b.superpotion + case when p_item = 'superpotion' then p_qty else 0 end,
    revive      = b.revive      + case when p_item = 'revive'      then p_qty else 0 end,
    updated_at = now()
  where b.profile_id = p_profile returning * into g;
  return g;
end $$;
revoke all on function public.pokehub_bag_add(uuid, text, int) from public, anon, authenticated;

-- uso interno: quantos de um item a bolsa tem
create or replace function public.pokehub_bag_qty(g public.pokehub_bag, p_item text)
returns int language sql immutable set search_path = '' as $$
  select case p_item when 'oran' then g.oran when 'sitrus' then g.sitrus when 'potion' then g.potion
                     when 'superpotion' then g.superpotion when 'revive' then g.revive else 0 end;
$$;
revoke all on function public.pokehub_bag_qty(public.pokehub_bag, text) from public, anon, authenticated;

-- 5) o que tem na bolsa
drop function if exists public.pokehub_bag_state(uuid, text);
create function public.pokehub_bag_state(p_profile uuid, p_secret text)
returns table (oran int, sitrus int, potion int, superpotion int, revive int)
language plpgsql security definer set search_path = '' as $$
declare g public.pokehub_bag;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  g := public.pokehub_bag_lock(p_profile);
  return query select g.oran, g.sitrus, g.potion, g.superpotion, g.revive;
end $$;

-- 6) usar um item na batalha: tira 1 da bolsa (erro 'sem item' se não tiver)
drop function if exists public.pokehub_bag_use(uuid, text, text);
create function public.pokehub_bag_use(p_profile uuid, p_secret text, p_item text)
returns table (oran int, sitrus int, potion int, superpotion int, revive int)
language plpgsql security definer set search_path = '' as $$
declare g public.pokehub_bag;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if public.pokehub_item_price(p_item) is null then raise exception 'item invalido' using errcode = '22023'; end if;
  g := public.pokehub_bag_lock(p_profile);
  if public.pokehub_bag_qty(g, p_item) < 1 then raise exception 'sem item' using errcode = 'P0001'; end if;
  g := public.pokehub_bag_add(p_profile, p_item, -1);
  update public.pokehub_bag b set used = b.used + 1 where b.profile_id = p_profile;
  return query select g.oran, g.sitrus, g.potion, g.superpotion, g.revive;
end $$;

-- 7) Market: comprar itens de batalha com PokéMoedas (no máximo 10 de cada na bolsa)
drop function if exists public.pokehub_market_item(uuid, text, text, int);
create function public.pokehub_market_item(p_profile uuid, p_secret text, p_item text, p_qty int)
returns table (coins int, oran int, sitrus int, potion int, superpotion int, revive int)
language plpgsql security definer set search_path = '' as $$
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

-- 8) Captura: a moita também pode esconder um item de batalha
--    (mesmo formato de resposta do 0005; o campo item agora pode ser
--     'poke', 'great', 'ultra', 'oran', 'sitrus', 'potion', 'superpotion' ou 'revive')
create or replace function public.pokehub_safari_throw(p_profile uuid, p_secret text, p_ball text default 'poke')
returns table (species int, shiny boolean, caught boolean, shakes int, balls int, great int, ultra int,
               refill_at timestamptz, catch_id bigint, is_new boolean, item text, used text, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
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

revoke all on function public.pokehub_bag_state(uuid, text) from public;
revoke all on function public.pokehub_bag_use(uuid, text, text) from public;
revoke all on function public.pokehub_market_item(uuid, text, text, int) from public;
revoke all on function public.pokehub_safari_throw(uuid, text, text) from public;
grant execute on function public.pokehub_bag_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_bag_use(uuid, text, text) to anon, authenticated;
grant execute on function public.pokehub_market_item(uuid, text, text, int) to anon, authenticated;
grant execute on function public.pokehub_safari_throw(uuid, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
