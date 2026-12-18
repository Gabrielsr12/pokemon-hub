-- POKE HUB v28 · Diamantes no lugar do dinheiro de verdade
-- 1) Moeda nova: Diamante (coluna diamonds na carteira). 800 PokéMoedas = 1 Diamante, trocando na Loja de Luxo ou no Market.
-- 2) A Loja de Luxo (skins, visual, troca de nome, Passe Premium) passa a cobrar em Diamantes.
-- 3) Todo o Pix sai: funções pix_* e a tabela de pedidos são apagadas. As funções api/ da Vercel também saíram do site.
-- 4) Login diário dá Diamantes nos dias 7, 14, 21 e 30.
-- Pode rodar de novo sem problema.

-- =================================================================================== CARTEIRA
alter table public.pokehub_wallet add column if not exists diamonds int not null default 0;
alter table public.pokehub_wallet drop constraint if exists pokehub_wallet_diamonds_check;
alter table public.pokehub_wallet add constraint pokehub_wallet_diamonds_check check (diamonds >= 0);

-- quantas PokéMoedas valem 1 Diamante
create or replace function public.pokehub_diamond_rate() returns int language sql immutable set search_path = '' as $$ select 800 $$;
grant execute on function public.pokehub_diamond_rate() to anon, authenticated;

-- prêmio 'diamonds' (login, passe, promoções...)
create or replace function public.pokehub_give(p_profile uuid, p_kind text, p_qty int, p_strict boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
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
revoke all on function public.pokehub_give(uuid, text, int, boolean) from public, anon, authenticated;

-- =================================================================================== CATÁLOGO EM DIAMANTES
-- price agora é em Diamantes (inteiro). Os preços em reais viram o mesmo número arredondado para cima (R$ 39,90 = 40 Diamantes).
alter table public.pokehub_shop_item alter column price type int using ceil(price)::int;
-- pacotes de PokéMoedas não fazem mais sentido (agora é o contrário: moedas viram diamantes)
delete from public.pokehub_shop_item where cat = 'coins';
update public.pokehub_shop_item set descr = 'Trilha Premium da temporada atual, +25% de XP, +200 moedas por login e cosméticos exclusivos.' where code = 'pass_premium';

-- preço do Premium vem do catálogo
create or replace function public.pokehub_pass_price() returns numeric language sql stable set search_path = '' as $$
  select coalesce((select i.price from public.pokehub_shop_item i where i.code = 'pass_premium'), 10)::numeric $$;

-- =================================================================================== SEM PIX
drop function if exists public.pokehub_pix_buy(uuid, text, text);
drop function if exists public.pokehub_pix_order_new(uuid, text);
drop function if exists public.pokehub_pix_order_get(uuid, text, uuid);
drop function if exists public.pokehub_pix_get(uuid);
drop function if exists public.pokehub_pix_attach(uuid, text, text, text, text, timestamptz);
drop function if exists public.pokehub_pix_paid(uuid, text, numeric);

create or replace function public.pokehub_pass_json(p_profile uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_pass; v_num int; v_tx int := public.pokehub_pass_tier_xp();
begin
  r := public.pokehub_pass_lock(p_profile);
  v_num := public.pokehub_pass_num(r.season);
  return jsonb_build_object(
    'season', r.season, 'num', v_num, 'ends', public.pokehub_pass_ends(), 'server_now', now(),
    'xp', r.xp, 'tier_xp', v_tx, 'tier', least(30, r.xp / v_tx), 'catch_xp_today', case when r.xp_day = public.pokehub_br_today() then r.catch_xp else 0 end,
    'premium', r.premium, 'free_got', to_jsonb(r.free_got), 'prem_got', to_jsonb(r.prem_got),
    'skin_free', public.pokehub_pass_skin(v_num, false), 'skin_prem', public.pokehub_pass_skin(v_num, true),
    'price', public.pokehub_pass_price()::int,
    'rewards', (select jsonb_agg(jsonb_build_object('tier', x.tier, 'premium', x.premium, 'kind', x.kind, 'qty', x.qty) order by x.tier, x.premium)
                from public.pokehub_pass_rewards() x),
    'coins', (select w.coins from public.pokehub_wallet w where w.profile_id = p_profile),
    'diamonds', (select w.diamonds from public.pokehub_wallet w where w.profile_id = p_profile));
end $$;
revoke all on function public.pokehub_pass_json(uuid) from public, anon, authenticated;

drop table if exists public.pokehub_pix_order;

-- =================================================================================== LOGIN COM DIAMANTES
create or replace function public.pokehub_login_rewards()
returns table (day int, kind text, qty int) language sql immutable set search_path = '' as $$
  select * from (values
    (1,'coins',100),(2,'poke',5),(3,'oran',3),(4,'coins',200),(5,'candy',5),(6,'potion',3),(7,'great',5),(7,'diamonds',1),
    (8,'coins',300),(9,'sitrus',3),(10,'candy',10),(11,'superpotion',3),(12,'great',8),(13,'coins',500),(14,'ultra',5),(14,'diamonds',2),
    (15,'revive',2),(16,'coins',600),(17,'candy',15),(18,'ultra',5),(19,'superpotion',5),(20,'coins',800),(21,'ultra',8),(21,'diamonds',3),
    (22,'coins',1000),(23,'candy',20),(24,'revive',4),(25,'coins',1200),(26,'ultra',10),(27,'superpotion',8),(27,'sitrus',5),
    (28,'coins',1500),(28,'candy',20),(29,'revive',5),(29,'ultra',10),(30,'diamonds',5),(30,'shiny',1)
  ) as x(day, kind, qty) $$;

-- =================================================================================== TROCAR MOEDAS POR DIAMANTES
create or replace function public.pokehub_diamond_buy(p_profile uuid, p_secret text, p_qty int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_cost int; w public.pokehub_wallet;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_qty is null or p_qty < 1 or p_qty > 100 then raise exception 'quantidade invalida' using errcode = '22023'; end if;
  v_cost := p_qty * public.pokehub_diamond_rate();
  perform public.pokehub_wallet_lock(p_profile);
  select * into w from public.pokehub_wallet x where x.profile_id = p_profile for update;
  if w.coins < v_cost then raise exception 'moedas insuficientes' using errcode = 'P0001', hint = w.coins::text; end if;
  update public.pokehub_wallet x set coins = x.coins - v_cost, spent = x.spent + v_cost, diamonds = x.diamonds + p_qty, updated_at = now()
  where x.profile_id = p_profile returning * into w;
  return jsonb_build_object('coins', w.coins, 'diamonds', w.diamonds, 'qty', p_qty, 'cost', v_cost);
end $$;

-- =================================================================================== COMPRAR NA LOJA DE LUXO
create or replace function public.pokehub_shop_json(p_profile uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'items', (select jsonb_agg(jsonb_build_object('code', i.code, 'cat', i.cat, 'name', i.name, 'descr', i.descr, 'price', i.price, 'qty', i.qty) order by i.sort, i.code)
              from public.pokehub_shop_item i where i.active),
    'owned', coalesce((select jsonb_agg(c.code order by c.code) from public.pokehub_cosmetics c where c.profile_id = p_profile), '[]'::jsonb),
    'equip', (select jsonb_build_object('frame', p.frame, 'name_color', p.name_color, 'ribbon', p.ribbon, 'card', p.card) from public.pokehub_profiles p where p.id = p_profile),
    'rename_credits', (select p.rename_credits from public.pokehub_profiles p where p.id = p_profile),
    'nickname', (select p.nickname from public.pokehub_profiles p where p.id = p_profile),
    'premium', exists (select 1 from public.pokehub_pass x where x.profile_id = p_profile and x.season = public.pokehub_pass_season() and x.premium),
    'worn', coalesce((select jsonb_agg(jsonb_build_object('form', c.form, 'catch_id', c.id, 'species', c.species)) from public.pokehub_catches c where c.profile_id = p_profile and c.form is not null), '[]'::jsonb),
    'coins', (select w.coins from public.pokehub_wallet w where w.profile_id = p_profile),
    'diamonds', coalesce((select w.diamonds from public.pokehub_wallet w where w.profile_id = p_profile), 0),
    'rate', public.pokehub_diamond_rate()) $$;
revoke all on function public.pokehub_shop_json(uuid) from public, anon, authenticated;

create or replace function public.pokehub_shop_buy(p_profile uuid, p_secret text, p_item text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare it public.pokehub_shop_item; w public.pokehub_wallet; v_season text := public.pokehub_pass_season(); g jsonb;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into it from public.pokehub_shop_item x where x.code = p_item and x.active;
  if it.code is null or it.cat = 'coins' then raise exception 'item invalido' using errcode = '22023'; end if;
  if it.cat = 'pass' and exists (select 1 from public.pokehub_pass x where x.profile_id = p_profile and x.season = v_season and x.premium) then
    raise exception 'ja premium' using errcode = 'P0001';
  end if;
  if it.cat in ('skin', 'frame', 'color', 'ribbon', 'card') and exists (select 1 from public.pokehub_cosmetics c where c.profile_id = p_profile and c.code = it.code) then
    raise exception 'ja tem' using errcode = 'P0001';
  end if;
  insert into public.pokehub_wallet (profile_id) values (p_profile) on conflict do nothing;
  perform public.pokehub_wallet_lock(p_profile);
  select * into w from public.pokehub_wallet x where x.profile_id = p_profile for update;
  if w.diamonds < it.price then raise exception 'sem diamantes' using errcode = 'P0001', hint = w.diamonds::text; end if;
  update public.pokehub_wallet x set diamonds = x.diamonds - it.price, updated_at = now() where x.profile_id = p_profile;
  g := public.pokehub_shop_grant(p_profile, it.code, v_season);
  return public.pokehub_shop_json(p_profile) || jsonb_build_object('grant', g);
end $$;

revoke all on function public.pokehub_diamond_buy(uuid, text, int) from public;
revoke all on function public.pokehub_shop_buy(uuid, text, text) from public;
grant execute on function public.pokehub_diamond_buy(uuid, text, int) to anon, authenticated;
grant execute on function public.pokehub_shop_buy(uuid, text, text) to anon, authenticated;
