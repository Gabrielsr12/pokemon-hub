-- v72 (2026-12-21): o Market também compra. Venda de itens da bolsa por PokéMoedas (pedido do Gabriel).
-- Rode depois da 0051. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0052_vender_desfazer.sql.
--
-- Preço de venda: Poké Bola 5 (as bolas voltam de graça a cada 12 h), Great Ball 25, Ultra Ball 50, Doce 5,
-- itens de batalha pela metade do preço (Oran 10, Sitrus 20, Potion 20, Super Potion 40, Revive 75),
-- pedras, Cabo de Ligação e MTs pela metade do preço do catálogo. MOs e varas de pesca não se vendem (são para sempre).
-- Limite: 500 PokéMoedas por dia em vendas (meia-noite de Brasília).

create table if not exists public.pokehub_sell (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  coins_today int not null default 0,
  total bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_sell enable row level security;
revoke all on public.pokehub_sell from anon, authenticated;

create or replace function public.pokehub_sell_lock(p_profile uuid)
returns public.pokehub_sell language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_sell; v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.pokehub_sell (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into r from public.pokehub_sell x where x.profile_id = p_profile for update;
  if r.day <> v_day then
    update public.pokehub_sell x set day = v_day, coins_today = 0 where x.profile_id = p_profile returning * into r;
  end if;
  return r;
end $$;
revoke all on function public.pokehub_sell_lock(uuid) from public, anon, authenticated;

-- preço de venda de 1 unidade (null = não se vende)
create or replace function public.pokehub_sell_price(p_item text)
returns int language sql stable security definer set search_path = '' as $$
  select case p_item
    when 'poke' then 5 when 'great' then 25 when 'ultra' then 50 when 'candy' then 5
    when 'oran' then 10 when 'sitrus' then 20 when 'potion' then 20 when 'superpotion' then 40 when 'revive' then 75
    else (select c.price / 2 from public.pokehub_item_catalog c where c.code = p_item and c.kind in ('stone', 'cord', 'tm')) end;
$$;
revoke all on function public.pokehub_sell_price(text) from public, anon, authenticated;

create or replace function public.pokehub_sell_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_sell;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_sell_lock(p_profile);
  return jsonb_build_object('coins_today', r.coins_today, 'cap', 500, 'total', r.total, 'next_reset', public.pokehub_br_next());
end $$;

-- vende p_qty unidades de p_item. Erros: 'nao vende', 'quantidade invalida', 'sem item', 'limite do dia' (hint = moedas que ainda cabem hoje)
create or replace function public.pokehub_market_sell(p_profile uuid, p_secret text, p_item text, p_qty int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_sell; w public.pokehub_wallet; v_price int; v_gain int; v_have int; v_b int; v_g int; v_u int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  v_price := public.pokehub_sell_price(p_item);
  if v_price is null or v_price < 1 then raise exception 'nao vende' using errcode = '22023'; end if;
  if p_qty is null or p_qty < 1 or p_qty > 99 then raise exception 'quantidade invalida' using errcode = '22023'; end if;
  r := public.pokehub_sell_lock(p_profile);
  v_gain := v_price * p_qty;
  if r.coins_today + v_gain > 500 then raise exception 'limite do dia' using errcode = 'P0001', hint = (500 - r.coins_today)::text; end if;

  if p_item in ('poke', 'great', 'ultra', 'candy') then
    insert into public.pokehub_balls as b (profile_id) values (p_profile) on conflict (profile_id) do nothing;
    select b.balls, b.great, b.ultra, b.candy into v_b, v_g, v_u, v_have from public.pokehub_balls b where b.profile_id = p_profile for update;
    if p_item = 'poke' then v_have := v_b; elsif p_item = 'great' then v_have := v_g; elsif p_item = 'ultra' then v_have := v_u; end if;
    if v_have < p_qty then raise exception 'sem item' using errcode = 'P0001'; end if;
    if p_item = 'candy' then
      update public.pokehub_balls b set candy = b.candy - p_qty where b.profile_id = p_profile;
    else
      if p_item = 'poke' then v_b := v_b - p_qty; elsif p_item = 'great' then v_g := v_g - p_qty; else v_u := v_u - p_qty; end if;
      -- sem nenhuma bola, a recarga grátis de 12 h começa (igual a quando a última bola é jogada)
      update public.pokehub_balls b set balls = v_b, great = v_g, ultra = v_u,
        refill_at = case when v_b + v_g + v_u = 0 then coalesce(b.refill_at, now() + interval '12 hours') else b.refill_at end
      where b.profile_id = p_profile;
    end if;
  elsif p_item in ('oran', 'sitrus', 'potion', 'superpotion', 'revive') then
    perform public.pokehub_bag_lock(p_profile);
    execute format('update public.pokehub_bag g set %1$I = g.%1$I - $1, updated_at = now() where g.profile_id = $2 and g.%1$I >= $1', p_item) using p_qty, p_profile;
    get diagnostics v_have = row_count;
    if v_have = 0 then raise exception 'sem item' using errcode = 'P0001'; end if;
  else
    update public.pokehub_inventory i set qty = i.qty - p_qty where i.profile_id = p_profile and i.item = p_item and i.qty >= p_qty;
    if not found then raise exception 'sem item' using errcode = 'P0001'; end if;
  end if;

  w := public.pokehub_wallet_lock(p_profile);
  update public.pokehub_wallet x set coins = x.coins + v_gain, earned = x.earned + v_gain, updated_at = now()
  where x.profile_id = p_profile returning x.coins into w.coins;
  update public.pokehub_sell x set coins_today = x.coins_today + v_gain, total = x.total + v_gain, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  return jsonb_build_object('item', p_item, 'qty', p_qty, 'gained', v_gain, 'coins', w.coins, 'coins_today', r.coins_today, 'cap', 500, 'total', r.total);
end $$;

revoke all on function public.pokehub_sell_state(uuid, text) from public;
revoke all on function public.pokehub_market_sell(uuid, text, text, int) from public;
grant execute on function public.pokehub_sell_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_market_sell(uuid, text, text, int) to anon, authenticated;

notify pgrst, 'reload schema';
