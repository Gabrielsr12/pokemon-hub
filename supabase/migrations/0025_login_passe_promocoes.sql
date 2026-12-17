-- POKE HUB v26: login diário de 30 dias, Passe de Batalha (grátis + Premium no Pix) e Promoções (dezembro de 2026)
-- Rode no SQL Editor do Supabase depois da 0024. Pode ser rodado de novo sem problema.
--
--   1) Login diário: 1 prêmio por dia (dia de Brasília), 30 dias com prêmios cada vez melhores.
--      Perder um dia NÃO zera: o próximo login pega o próximo prêmio. Depois do dia 30 o calendário recomeça.
--      Dia 30: 3.000 PokéMoedas + um Pokémon inicial BRILHANTE surpresa no PC.
--   2) Passe de Batalha: uma temporada por mês (temporada 1 = dezembro de 2026), 30 níveis de 500 XP.
--      XP: login diário +150, missão diária +100, missão semanal +250, bônus do dia +150, bônus da semana +400,
--      cada captura +10 (até 200 por dia). Trilha grátis com prêmios bons e um Pikachu com roupa no nível 30.
--      Trilha Premium (paga uma vez por temporada, no Pix) com prêmios melhores, brilhantes e um Pikachu de boné raro.
--   3) Pix: o pedido nasce aqui (pokehub_pix_order_new) e o QR Code vem do Mercado Pago pela função do Vercel
--      (api/pix.js). Só o servidor (chave secreta do Supabase) consegue marcar um pedido como pago.
--   4) Promoções: 3 ofertas por dia em PokéMoedas, com desconto, 1 compra de cada por dia.
--
-- Prêmio que não cabe (Bolsa com 30 bolas, 10 de cada item, 50 doces) vira PokéMoedas pelo preço do Market.

-- =================================================================================== ENTREGA DE PRÊMIOS
-- uso interno: entrega p_qty de p_kind. p_strict = true dá erro se não couber (compra); senão o que sobra vira moedas.
-- kinds: coins, poke, great, ultra, candy, oran, sitrus, potion, superpotion, revive, xp, shiny, skin:<roupa>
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

-- =================================================================================== PASSE DE BATALHA
create table if not exists public.pokehub_pass (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  season text not null,                         -- 'YYYY-MM' (mês de Brasília)
  xp int not null default 0 check (xp >= 0),
  xp_day date,                                  -- dia do contador de XP de captura
  catch_xp int not null default 0,              -- XP de captura ganho no xp_day (máx. 200)
  premium boolean not null default false,
  paid_at timestamptz,
  free_got int[] not null default '{}',         -- níveis já resgatados na trilha grátis
  prem_got int[] not null default '{}',         -- níveis já resgatados na trilha Premium
  primary key (profile_id, season)
);
alter table public.pokehub_pass enable row level security;
revoke all on public.pokehub_pass from anon, authenticated;

create or replace function public.pokehub_pass_season() returns text language sql stable set search_path = '' as $$
  select to_char(public.pokehub_br_today(), 'YYYY-MM') $$;
-- número da temporada: dezembro de 2026 = 1
create or replace function public.pokehub_pass_num(p_season text) returns int language sql immutable set search_path = '' as $$
  select (split_part(p_season, '-', 1)::int - 2026) * 12 + split_part(p_season, '-', 2)::int - 11 $$;
-- fim da temporada: dia 1 do mês seguinte, meia-noite de Brasília
create or replace function public.pokehub_pass_ends() returns timestamptz language sql stable set search_path = '' as $$
  select (date_trunc('month', public.pokehub_br_today()::timestamp) + interval '1 month') at time zone 'America/Sao_Paulo' $$;
create or replace function public.pokehub_pass_price() returns numeric language sql immutable set search_path = '' as $$ select 9.90::numeric $$;
create or replace function public.pokehub_pass_tier_xp() returns int language sql immutable set search_path = '' as $$ select 500 $$;

-- roupa do nível 30 (muda a cada temporada): grátis = Pikachu cosplay; Premium = Pikachu de boné
create or replace function public.pokehub_pass_skin(p_num int, p_premium boolean) returns text language sql immutable set search_path = '' as $$
  select case when p_premium
    then (array['world-cap','original-cap','partner-cap','hoenn-cap','sinnoh-cap','unova-cap','kalos-cap','alola-cap'])[1 + ((greatest(p_num, 1) - 1) % 8)]
    else (array['cosplay','rock-star','belle','pop-star','phd','libre'])[1 + ((greatest(p_num, 1) - 1) % 6)] end $$;

-- prêmios de cada nível (kind 'skin' vira 'skin:<roupa da temporada>' na entrega)
create or replace function public.pokehub_pass_rewards()
returns table (tier int, premium boolean, kind text, qty int) language sql immutable set search_path = '' as $$
  select * from (values
    (1,false,'coins',100),(2,false,'poke',5),(3,false,'oran',2),(4,false,'candy',5),(5,false,'great',3),
    (6,false,'coins',150),(7,false,'potion',2),(8,false,'candy',5),(9,false,'coins',200),(10,false,'great',5),
    (11,false,'sitrus',2),(12,false,'coins',200),(13,false,'candy',8),(14,false,'superpotion',2),(15,false,'ultra',3),
    (16,false,'coins',250),(17,false,'oran',4),(18,false,'candy',10),(19,false,'coins',300),(20,false,'ultra',4),
    (21,false,'potion',4),(22,false,'coins',300),(23,false,'revive',1),(24,false,'candy',10),(25,false,'ultra',5),
    (26,false,'coins',400),(27,false,'superpotion',3),(28,false,'revive',2),(29,false,'coins',500),(30,false,'skin',1),
    (1,true,'coins',400),(2,true,'great',5),(3,true,'candy',10),(4,true,'superpotion',3),(5,true,'ultra',5),
    (6,true,'coins',600),(7,true,'revive',2),(8,true,'candy',15),(9,true,'coins',800),(10,true,'shiny',1),
    (11,true,'ultra',6),(12,true,'coins',800),(13,true,'revive',3),(14,true,'candy',20),(15,true,'coins',1500),(15,true,'ultra',5),
    (16,true,'superpotion',5),(17,true,'coins',1000),(18,true,'ultra',8),(19,true,'revive',4),(20,true,'shiny',1),
    (21,true,'coins',1200),(22,true,'candy',25),(23,true,'ultra',10),(24,true,'coins',1500),(25,true,'revive',5),
    (26,true,'coins',2000),(27,true,'superpotion',8),(28,true,'ultra',10),(29,true,'coins',3000),(30,true,'skin',1),(30,true,'coins',2000)
  ) as x(tier, premium, kind, qty) $$;

-- uso interno: linha do passe da temporada atual (cria se faltar), travada para atualizar
create or replace function public.pokehub_pass_lock(p_profile uuid) returns public.pokehub_pass
language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_pass; v_s text := public.pokehub_pass_season();
begin
  insert into public.pokehub_pass (profile_id, season) values (p_profile, v_s) on conflict do nothing;
  select * into r from public.pokehub_pass x where x.profile_id = p_profile and x.season = v_s for update;
  return r;
end $$;
revoke all on function public.pokehub_pass_lock(uuid) from public, anon, authenticated;

-- uso interno: soma XP no passe (captura tem teto de 200 por dia)
create or replace function public.pokehub_pass_add_xp(p_profile uuid, p_n int, p_src text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_pass; v_n int := coalesce(p_n, 0); v_today date := public.pokehub_br_today();
begin
  if p_profile is null or v_n <= 0 then return; end if;
  r := public.pokehub_pass_lock(p_profile);
  if p_src = 'catch' then
    if r.xp_day is distinct from v_today then r.catch_xp := 0; end if;
    v_n := least(v_n, 200 - r.catch_xp);
    if v_n <= 0 then return; end if;
    update public.pokehub_pass x set xp = x.xp + v_n, xp_day = v_today, catch_xp = r.catch_xp + v_n
    where x.profile_id = p_profile and x.season = r.season;
  else
    update public.pokehub_pass x set xp = x.xp + v_n where x.profile_id = p_profile and x.season = r.season;
  end if;
end $$;
revoke all on function public.pokehub_pass_add_xp(uuid, int, text) from public, anon, authenticated;

-- XP por missão resgatada e por captura (gatilhos)
create or replace function public.pokehub_pass_on_mission() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.pokehub_pass_add_xp(new.profile_id,
    case when new.code = 'bonus' then (case when new.period like 'w:%' then 400 else 150 end)
         when new.period like 'w:%' then 250 else 100 end, 'mission');
  return null;
end $$;
drop trigger if exists pokehub_pass_on_mission on public.pokehub_mission_claim;
create trigger pokehub_pass_on_mission after insert on public.pokehub_mission_claim for each row execute function public.pokehub_pass_on_mission();

create or replace function public.pokehub_pass_on_catch() returns trigger
language plpgsql security definer set search_path = '' as $$
begin perform public.pokehub_pass_add_xp(new.profile_id, 10, 'catch'); return null; end $$;
drop trigger if exists pokehub_pass_on_catch on public.pokehub_catches;
create trigger pokehub_pass_on_catch after insert on public.pokehub_catches for each row execute function public.pokehub_pass_on_catch();

-- uso interno: estado do passe em JSON
create or replace function public.pokehub_pass_json(p_profile uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_pass; v_num int; v_tx int := public.pokehub_pass_tier_xp(); v_pend uuid;
begin
  r := public.pokehub_pass_lock(p_profile);
  v_num := public.pokehub_pass_num(r.season);
  select o.id into v_pend from public.pokehub_pix_order o
   where o.profile_id = p_profile and o.season = r.season and o.status = 'pending' and o.created_at > now() - interval '1 day'
   order by o.created_at desc limit 1;
  return jsonb_build_object(
    'season', r.season, 'num', v_num, 'ends', public.pokehub_pass_ends(), 'server_now', now(),
    'xp', r.xp, 'tier_xp', v_tx, 'tier', least(30, r.xp / v_tx), 'catch_xp_today', case when r.xp_day = public.pokehub_br_today() then r.catch_xp else 0 end,
    'premium', r.premium, 'free_got', to_jsonb(r.free_got), 'prem_got', to_jsonb(r.prem_got),
    'skin_free', public.pokehub_pass_skin(v_num, false), 'skin_prem', public.pokehub_pass_skin(v_num, true),
    'price', public.pokehub_pass_price(), 'pending_order', v_pend,
    'rewards', (select jsonb_agg(jsonb_build_object('tier', x.tier, 'premium', x.premium, 'kind', x.kind, 'qty', x.qty) order by x.tier, x.premium)
                from public.pokehub_pass_rewards() x),
    'coins', (select w.coins from public.pokehub_wallet w where w.profile_id = p_profile));
end $$;
revoke all on function public.pokehub_pass_json(uuid) from public, anon, authenticated;

create or replace function public.pokehub_pass_state(p_profile uuid, p_secret text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_pass_json(p_profile);
end $$;

-- resgata um nível (p_tier 1..30) de uma trilha, ou tudo o que estiver liberado (p_tier = 0)
create or replace function public.pokehub_pass_claim(p_profile uuid, p_secret text, p_tier int, p_premium boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_pass; v_top int; v_num int; t record; v_got jsonb := '[]'::jsonb; v_kind text; v_n int := 0;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_pass_lock(p_profile);
  v_top := least(30, r.xp / public.pokehub_pass_tier_xp()); v_num := public.pokehub_pass_num(r.season);
  if p_tier is null or p_tier < 0 or p_tier > 30 then raise exception 'nivel invalido' using errcode = '22023'; end if;
  if p_tier > 0 then
    if p_tier > v_top then raise exception 'nivel bloqueado' using errcode = 'P0001'; end if;
    if p_premium and not r.premium then raise exception 'sem premium' using errcode = 'P0001'; end if;
    if (p_premium and p_tier = any(r.prem_got)) or (not p_premium and p_tier = any(r.free_got)) then raise exception 'ja resgatado' using errcode = 'P0001'; end if;
  end if;
  for t in select x.tier, x.premium, x.kind, x.qty from public.pokehub_pass_rewards() x
    where x.tier <= v_top and (case when p_tier > 0 then x.tier = p_tier and x.premium = p_premium else (not x.premium or r.premium) end)
      and not (case when x.premium then x.tier = any(r.prem_got) else x.tier = any(r.free_got) end)
    order by x.tier, x.premium
  loop
    v_kind := case when t.kind = 'skin' then 'skin:' || public.pokehub_pass_skin(v_num, t.premium) else t.kind end;
    v_got := v_got || (public.pokehub_give(p_profile, v_kind, t.qty, false) || jsonb_build_object('tier', t.tier, 'premium', t.premium));
    v_n := v_n + 1;
  end loop;
  if v_n = 0 then raise exception 'nada para resgatar' using errcode = 'P0001'; end if;
  update public.pokehub_pass x set
    free_got = array(select distinct unnest(x.free_got || array(select (e->>'tier')::int from jsonb_array_elements(v_got) e where not (e->>'premium')::boolean)) order by 1),
    prem_got = array(select distinct unnest(x.prem_got || array(select (e->>'tier')::int from jsonb_array_elements(v_got) e where (e->>'premium')::boolean)) order by 1)
  where x.profile_id = p_profile and x.season = r.season;
  return public.pokehub_pass_json(p_profile) || jsonb_build_object('got', v_got);
end $$;

-- =================================================================================== PIX (PASSE PREMIUM)
create table if not exists public.pokehub_pix_order (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  season text not null,
  item text not null default 'pass_premium',
  amount numeric(10,2) not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'canceled')),
  mp_payment_id text,
  qr_code text, qr_base64 text, ticket_url text, expires_at timestamptz,
  paid_amount numeric(10,2), paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists pokehub_pix_order_profile_idx on public.pokehub_pix_order (profile_id, created_at desc);
create unique index if not exists pokehub_pix_order_mp_idx on public.pokehub_pix_order (mp_payment_id) where mp_payment_id is not null;
alter table public.pokehub_pix_order enable row level security;
revoke all on public.pokehub_pix_order from anon, authenticated;

-- jogador: abre (ou reaproveita) o pedido do Premium da temporada atual. O QR Code vem depois, de api/pix.js.
create or replace function public.pokehub_pix_order_new(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_pass; o public.pokehub_pix_order;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_pass_lock(p_profile);
  if r.premium then raise exception 'ja premium' using errcode = 'P0001'; end if;
  select * into o from public.pokehub_pix_order x
   where x.profile_id = p_profile and x.season = r.season and x.status = 'pending' and x.created_at > now() - interval '1 day'
   order by x.created_at desc limit 1;
  if o.id is null then
    if (select count(*) from public.pokehub_pix_order x where x.profile_id = p_profile and x.created_at > now() - interval '1 day') >= 10 then
      raise exception 'muitos pedidos' using errcode = 'P0001';
    end if;
    insert into public.pokehub_pix_order (profile_id, season, amount) values (p_profile, r.season, public.pokehub_pass_price()) returning * into o;
  end if;
  return jsonb_build_object('id', o.id, 'amount', o.amount, 'season', o.season, 'status', o.status, 'qr_code', o.qr_code,
    'qr_base64', o.qr_base64, 'ticket_url', o.ticket_url, 'expires_at', o.expires_at);
end $$;

-- jogador: situação de um pedido seu
create or replace function public.pokehub_pix_order_get(p_profile uuid, p_secret text, p_order uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o public.pokehub_pix_order;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into o from public.pokehub_pix_order x where x.id = p_order and x.profile_id = p_profile;
  if o.id is null then raise exception 'pedido nao encontrado' using errcode = 'P0001'; end if;
  return jsonb_build_object('id', o.id, 'amount', o.amount, 'season', o.season, 'status', o.status, 'expires_at', o.expires_at, 'paid_at', o.paid_at);
end $$;

-- só o servidor (api/pix.js com a chave secreta): ler pedido, guardar o QR Code e confirmar o pagamento
create or replace function public.pokehub_pix_get(p_order uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(o) from public.pokehub_pix_order o where o.id = p_order $$;

create or replace function public.pokehub_pix_attach(p_order uuid, p_mp_id text, p_qr text, p_b64 text, p_ticket text, p_expires timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o public.pokehub_pix_order;
begin
  update public.pokehub_pix_order x set mp_payment_id = p_mp_id, qr_code = p_qr, qr_base64 = p_b64, ticket_url = p_ticket, expires_at = p_expires
  where x.id = p_order and x.status = 'pending' returning * into o;
  return to_jsonb(o);
end $$;

create or replace function public.pokehub_pix_paid(p_order uuid, p_mp_id text, p_amount numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o public.pokehub_pix_order;
begin
  select * into o from public.pokehub_pix_order x where x.id = p_order for update;
  if o.id is null then raise exception 'pedido nao encontrado' using errcode = 'P0001'; end if;
  if o.status = 'paid' then return jsonb_build_object('status', 'paid', 'already', true); end if;
  if coalesce(p_amount, 0) + 0.001 < o.amount then raise exception 'valor menor que o pedido' using errcode = 'P0001'; end if;
  update public.pokehub_pix_order x set status = 'paid', paid_at = now(), paid_amount = p_amount, mp_payment_id = coalesce(p_mp_id, x.mp_payment_id)
  where x.id = p_order;
  insert into public.pokehub_pass as ps (profile_id, season, premium, paid_at) values (o.profile_id, o.season, true, now())
  on conflict (profile_id, season) do update set premium = true, paid_at = coalesce(ps.paid_at, now());
  return jsonb_build_object('status', 'paid', 'already', false, 'profile_id', o.profile_id, 'season', o.season);
end $$;

-- =================================================================================== LOGIN DIÁRIO
create table if not exists public.pokehub_login (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  claimed int not null default 0 check (claimed between 0 and 30),   -- dias resgatados no calendário atual
  last_day date,
  cycles int not null default 0,                                       -- calendários completos
  total int not null default 0
);
alter table public.pokehub_login enable row level security;
revoke all on public.pokehub_login from anon, authenticated;

create or replace function public.pokehub_login_rewards()
returns table (day int, kind text, qty int) language sql immutable set search_path = '' as $$
  select * from (values
    (1,'coins',100),(2,'poke',5),(3,'oran',3),(4,'coins',200),(5,'candy',5),(6,'potion',3),(7,'great',5),(7,'coins',300),
    (8,'coins',300),(9,'sitrus',3),(10,'candy',10),(11,'superpotion',3),(12,'great',8),(13,'coins',500),(14,'ultra',5),(14,'coins',500),
    (15,'revive',2),(16,'coins',600),(17,'candy',15),(18,'ultra',5),(19,'superpotion',5),(20,'coins',800),(21,'ultra',8),(21,'revive',3),
    (22,'coins',1000),(23,'candy',20),(24,'revive',4),(25,'coins',1200),(26,'ultra',10),(27,'superpotion',8),(27,'sitrus',5),
    (28,'coins',1500),(28,'candy',20),(29,'revive',5),(29,'ultra',10),(30,'coins',3000),(30,'shiny',1)
  ) as x(day, kind, qty) $$;

create or replace function public.pokehub_login_json(p_profile uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.pokehub_login; v_today date := public.pokehub_br_today(); v_done boolean;
begin
  insert into public.pokehub_login (profile_id) values (p_profile) on conflict do nothing;
  select * into l from public.pokehub_login x where x.profile_id = p_profile;
  v_done := l.last_day = v_today;
  return jsonb_build_object(
    'claimed', case when not v_done and l.claimed >= 30 then 0 else l.claimed end,   -- calendário novo aparece zerado
    'today_done', coalesce(v_done, false),
    'next_day', case when v_done then null when l.claimed >= 30 then 1 else l.claimed + 1 end,
    'cycles', l.cycles, 'total', l.total, 'next_at', public.pokehub_br_next(), 'server_now', now(),
    'rewards', (select jsonb_agg(jsonb_build_object('day', x.day, 'kind', x.kind, 'qty', x.qty) order by x.day) from public.pokehub_login_rewards() x),
    'coins', (select w.coins from public.pokehub_wallet w where w.profile_id = p_profile));
end $$;
revoke all on function public.pokehub_login_json(uuid) from public, anon, authenticated;

create or replace function public.pokehub_login_state(p_profile uuid, p_secret text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_login_json(p_profile);
end $$;

create or replace function public.pokehub_login_claim(p_profile uuid, p_secret text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.pokehub_login; v_today date := public.pokehub_br_today(); v_day int; t record; v_got jsonb := '[]'::jsonb;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  insert into public.pokehub_login (profile_id) values (p_profile) on conflict do nothing;
  select * into l from public.pokehub_login x where x.profile_id = p_profile for update;
  if l.last_day = v_today then raise exception 'ja resgatou hoje' using errcode = 'P0001'; end if;
  if l.claimed >= 30 then l.claimed := 0; l.cycles := l.cycles + 1; end if;
  v_day := l.claimed + 1;
  for t in select x.kind, x.qty from public.pokehub_login_rewards() x where x.day = v_day loop
    v_got := v_got || public.pokehub_give(p_profile, t.kind, t.qty, false);
  end loop;
  update public.pokehub_login x set claimed = v_day, last_day = v_today, cycles = l.cycles, total = x.total + 1 where x.profile_id = p_profile;
  perform public.pokehub_pass_add_xp(p_profile, 150, 'login');
  return public.pokehub_login_json(p_profile) || jsonb_build_object('got', v_got, 'day', v_day);
end $$;

-- =================================================================================== PROMOÇÕES
create table if not exists public.pokehub_promo_buy (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  day date not null, code text not null, price int not null, bought_at timestamptz not null default now(),
  primary key (profile_id, day, code)
);
alter table public.pokehub_promo_buy enable row level security;
revoke all on public.pokehub_promo_buy from anon, authenticated;

-- ofertas possíveis (até 2 itens cada). old = preço normal somado no Market
create or replace function public.pokehub_promo_pool()
returns table (code text, name text, k1 text, q1 int, k2 text, q2 int, price int, old int) language sql immutable set search_path = '' as $$
  select * from (values
    ('ultra5',  'Caixa de Ultra Balls',     'ultra', 5, null, 0, 300, 500),
    ('great10', 'Pacote de Great Balls',    'great', 10, null, 0, 300, 500),
    ('candy20', 'Saco de Doces',            'candy', 20, null, 0, 120, 200),
    ('revive3', 'Trio de Revives',          'revive', 3, null, 0, 270, 450),
    ('potkit',  'Kit de Cura',              'potion', 3, 'superpotion', 3, 210, 360),
    ('berry',   'Cesta de Berries',         'oran', 5, 'sitrus', 5, 170, 300),
    ('super',   'Kit do Campeão',           'superpotion', 5, 'revive', 2, 420, 700),
    ('mix',     'Mochila do Treinador',     'great', 5, 'ultra', 3, 330, 550),
    ('xp500',   'Turbo do Passe (+500 XP)', 'xp', 500, null, 0, 400, 0),
    ('xp1000',  'Mega Turbo (+1.000 XP)',   'xp', 1000, 'candy', 10, 700, 0)
  ) as x(code, name, k1, q1, k2, q2, price, old) $$;

-- as 3 ofertas de hoje (sorteio fixo do dia; o Turbo do Passe aparece todo sábado)
create or replace function public.pokehub_promo_today()
returns table (code text, name text, k1 text, q1 int, k2 text, q2 int, price int, old int) language sql stable set search_path = '' as $$
  select p.* from public.pokehub_promo_pool() p
  order by case when extract(isodow from public.pokehub_br_today()) = 6 and p.code = 'xp500' then 0 else 1 end,
           md5(public.pokehub_br_today()::text || p.code)
  limit 3 $$;

create or replace function public.pokehub_promo_json(p_profile uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ends', public.pokehub_br_next(), 'server_now', now(),
    'coins', (select w.coins from public.pokehub_wallet w where w.profile_id = p_profile),
    'list', (select jsonb_agg(jsonb_build_object('code', t.code, 'name', t.name, 'items',
               case when t.k2 is null then jsonb_build_array(jsonb_build_object('kind', t.k1, 'qty', t.q1))
                    else jsonb_build_array(jsonb_build_object('kind', t.k1, 'qty', t.q1), jsonb_build_object('kind', t.k2, 'qty', t.q2)) end,
               'price', t.price, 'old', t.old,
               'bought', exists (select 1 from public.pokehub_promo_buy b where b.profile_id = p_profile and b.day = public.pokehub_br_today() and b.code = t.code)))
             from public.pokehub_promo_today() t)) $$;
revoke all on function public.pokehub_promo_json(uuid) from public, anon, authenticated;

create or replace function public.pokehub_promos(p_profile uuid, p_secret text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_promo_json(p_profile);
end $$;

create or replace function public.pokehub_promo_buy(p_profile uuid, p_secret text, p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t record; w public.pokehub_wallet; v_got jsonb := '[]'::jsonb;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into t from public.pokehub_promo_today() x where x.code = p_code;
  if t.code is null then raise exception 'oferta encerrada' using errcode = 'P0001'; end if;
  if exists (select 1 from public.pokehub_promo_buy b where b.profile_id = p_profile and b.day = public.pokehub_br_today() and b.code = p_code) then
    raise exception 'ja comprou' using errcode = 'P0001';
  end if;
  w := public.pokehub_wallet_lock(p_profile);
  if w.coins < t.price then raise exception 'moedas insuficientes' using errcode = 'P0001', hint = w.coins::text; end if;
  update public.pokehub_wallet x set coins = x.coins - t.price, spent = x.spent + t.price, updated_at = now() where x.profile_id = p_profile;
  v_got := v_got || public.pokehub_give(p_profile, t.k1, t.q1, true);
  if t.k2 is not null then v_got := v_got || public.pokehub_give(p_profile, t.k2, t.q2, true); end if;
  insert into public.pokehub_promo_buy (profile_id, day, code, price) values (p_profile, public.pokehub_br_today(), p_code, t.price);
  return public.pokehub_promo_json(p_profile) || jsonb_build_object('got', v_got);
end $$;

-- =================================================================================== PERMISSÕES
revoke all on function public.pokehub_pass_state(uuid, text) from public;
revoke all on function public.pokehub_pass_claim(uuid, text, int, boolean) from public;
revoke all on function public.pokehub_pix_order_new(uuid, text) from public;
revoke all on function public.pokehub_pix_order_get(uuid, text, uuid) from public;
revoke all on function public.pokehub_login_state(uuid, text) from public;
revoke all on function public.pokehub_login_claim(uuid, text) from public;
revoke all on function public.pokehub_promos(uuid, text) from public;
revoke all on function public.pokehub_promo_buy(uuid, text, text) from public;
grant execute on function public.pokehub_pass_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_pass_claim(uuid, text, int, boolean) to anon, authenticated;
grant execute on function public.pokehub_pix_order_new(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_pix_order_get(uuid, text, uuid) to anon, authenticated;
grant execute on function public.pokehub_login_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_login_claim(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_promos(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_promo_buy(uuid, text, text) to anon, authenticated;

-- Pix: só a chave secreta (service_role) chega aqui
revoke all on function public.pokehub_pix_get(uuid) from public, anon, authenticated;
revoke all on function public.pokehub_pix_attach(uuid, text, text, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.pokehub_pix_paid(uuid, text, numeric) from public, anon, authenticated;
grant execute on function public.pokehub_pix_get(uuid) to service_role;
grant execute on function public.pokehub_pix_attach(uuid, text, text, text, text, timestamptz) to service_role;
grant execute on function public.pokehub_pix_paid(uuid, text, numeric) to service_role;

grant execute on function public.pokehub_pass_season() to anon, authenticated;
grant execute on function public.pokehub_pass_rewards() to anon, authenticated;
grant execute on function public.pokehub_login_rewards() to anon, authenticated;
