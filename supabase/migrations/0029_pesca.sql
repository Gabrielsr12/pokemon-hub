-- v33 (2026-12-19): Pesca no Lago. Rode depois da 0028. Pode rodar de novo sem problema.
--
-- O jogo roda no navegador (lançar, esperar a fisgada, puxar a linha). O servidor:
--   * sorteia o Pokémon na hora do lançamento (pokehub_fish_cast), conforme a vara escolhida;
--   * só entrega o Pokémon em pokehub_fish_end se a linha ficou na água pelo menos 3 segundos;
--   * limita a 15 Pokémon pescados por dia (meia-noite de Brasília). Linha que escapa não conta;
--   * as PokéMoedas da captura vêm do gatilho de sempre (+10, +15 espécie nova, +50 brilhante).
-- Varas: Vara Velha (todo mundo tem), Vara Boa (1.500) e Super Vara (4.000), compradas no Market e permanentes.
-- Limite conhecido (igual às outras telas): quem sabe usar o console pode dizer que puxou certo, mas nunca
-- passa de 1 Pokémon a cada 3 segundos nem dos 15 do dia.

-- 1) Varas no catálogo de itens (compra pelo pokehub_item_buy, como as MOs: uma de cada) ------------------------------
alter table public.pokehub_item_catalog drop constraint if exists pokehub_item_catalog_kind_check;
alter table public.pokehub_item_catalog add constraint pokehub_item_catalog_kind_check check (kind in ('stone', 'cord', 'tm', 'hm', 'rod'));
insert into public.pokehub_item_catalog (code, kind, move, price, compat) values
('good-rod', 'rod', null, 1500, null), ('super-rod', 'rod', null, 4000, null)
on conflict (code) do update set kind = excluded.kind, price = excluded.price;

create or replace function public.pokehub_item_buy(p_profile uuid, p_secret text, p_item text, p_qty int default 1)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare it public.pokehub_item_catalog; w public.pokehub_wallet; v_have int; v_cost int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into it from public.pokehub_item_catalog c where c.code = p_item;
  if it.code is null then raise exception 'item invalido' using errcode = '22023'; end if;
  if p_qty is null or p_qty < 1 or p_qty > 10 or (it.kind in ('hm', 'rod') and p_qty <> 1) then raise exception 'quantidade invalida' using errcode = '22023'; end if;
  w := public.pokehub_wallet_lock(p_profile);
  select i.qty into v_have from public.pokehub_inventory i where i.profile_id = p_profile and i.item = p_item for update;
  v_have := coalesce(v_have, 0);
  if it.kind in ('hm', 'rod') and v_have > 0 then raise exception 'ja tem' using errcode = 'P0001'; end if;
  if v_have + p_qty > 99 then raise exception 'bolsa cheia' using errcode = 'P0001', hint = (99 - v_have)::text; end if;
  v_cost := it.price * p_qty;
  if w.coins < v_cost then raise exception 'moedas insuficientes' using errcode = 'P0001', hint = w.coins::text; end if;
  update public.pokehub_wallet x set coins = x.coins - v_cost, spent = x.spent + v_cost, updated_at = now() where x.profile_id = p_profile;
  insert into public.pokehub_inventory as i (profile_id, item, qty) values (p_profile, p_item, p_qty)
  on conflict (profile_id, item) do update set qty = i.qty + excluded.qty;
  return public.pokehub_items_json(p_profile) || jsonb_build_object('bought', p_item, 'qty', p_qty, 'cost', v_cost);
end $$;
revoke all on function public.pokehub_item_buy(uuid, text, text, int) from public;
grant execute on function public.pokehub_item_buy(uuid, text, text, int) to anon, authenticated;

-- 2) Estado da pesca por jogador -------------------------------------------------------------------------------------
create table if not exists public.pokehub_fishing (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  cast_at timestamptz,             -- linha na água (null = nenhuma)
  rod text,                        -- old, good, super
  species int,                     -- quem vai morder (sorteado no lançamento)
  shiny boolean not null default false,
  tier int not null default 1,     -- dificuldade 1 a 4 (pela taxa de captura)
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  caught_today int not null default 0,
  casts int not null default 0,
  caught int not null default 0,
  best_tier int not null default 0,
  last_species int,
  last_shiny boolean,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_fishing enable row level security;
revoke all on public.pokehub_fishing from anon, authenticated;

create or replace function public.pokehub_fish_lock(p_profile uuid)
returns public.pokehub_fishing language plpgsql security definer set search_path = '' as $$
declare f public.pokehub_fishing; v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.pokehub_fishing (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into f from public.pokehub_fishing x where x.profile_id = p_profile for update;
  if f.day <> v_day then
    update public.pokehub_fishing x set day = v_day, caught_today = 0 where x.profile_id = p_profile returning * into f;
  end if;
  return f;
end $$;
revoke all on function public.pokehub_fish_lock(uuid) from public, anon, authenticated;

-- quem mora no lago: Pokémon do tipo Água (sem lendários nem míticos) mais Dratini e Dragonair.
-- Vara Velha: até 350 de status base; Vara Boa: até 480; Super Vara: todos, e os grandes (acima de 480) com peso x3.
-- Peso = taxa de captura + 15 (os raros aparecem menos), igual à Captura.
create or replace function public.pokehub_fish_pool(p_rod text)
returns table (id int, w int) language sql stable security definer set search_path = '' as $$
  select s.id, (s.capture_rate + 15) * (case when p_rod = 'super' and s.bst > 480 then 3 else 1 end)
  from public.pokehub_species s
  where not s.legendary and not s.mythical
    and ('water' in (s.t1, coalesce(s.t2, '')) or (s.id in (147, 148) and p_rod <> 'old'))
    and s.bst <= case p_rod when 'old' then 350 when 'good' then 480 else 9999 end;
$$;
revoke all on function public.pokehub_fish_pool(text) from public, anon, authenticated;

create or replace function public.pokehub_fish_json(f public.pokehub_fishing)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('caught_today', f.caught_today, 'limit', 15, 'caught', f.caught, 'casts', f.casts, 'best_tier', f.best_tier,
    'rods', jsonb_build_array('old')
      || case when exists (select 1 from public.pokehub_inventory i where i.profile_id = f.profile_id and i.item = 'good-rod' and i.qty > 0) then '["good"]'::jsonb else '[]'::jsonb end
      || case when exists (select 1 from public.pokehub_inventory i where i.profile_id = f.profile_id and i.item = 'super-rod' and i.qty > 0) then '["super"]'::jsonb else '[]'::jsonb end,
    'next_at', public.pokehub_br_next(), 'server_now', now());
$$;
revoke all on function public.pokehub_fish_json(public.pokehub_fishing) from public, anon, authenticated;

create or replace function public.pokehub_fish_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_fish_json(public.pokehub_fish_lock(p_profile));
end $$;

-- lança a linha: sorteia quem vai morder e devolve só a dificuldade (o Pokémon aparece quando sai da água)
create or replace function public.pokehub_fish_cast(p_profile uuid, p_secret text, p_rod text default 'old')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare f public.pokehub_fishing; v_pick double precision := random(); v_sp int; v_cr int; v_tier int; v_sh boolean;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_rod not in ('old', 'good', 'super') then raise exception 'vara invalida' using errcode = '22023'; end if;
  if p_rod <> 'old' and not exists (select 1 from public.pokehub_inventory i where i.profile_id = p_profile and i.item = p_rod || '-rod' and i.qty > 0) then
    raise exception 'sem vara' using errcode = 'P0001';
  end if;
  f := public.pokehub_fish_lock(p_profile);
  if f.caught_today >= 15 then raise exception 'limite do dia' using errcode = 'P0001'; end if;

  select p.id into v_sp from (
    select x.id, sum(x.w) over (order by x.id) as cum, sum(x.w) over () as tot from public.pokehub_fish_pool(p_rod) x) p
  where p.cum >= v_pick * p.tot order by p.cum limit 1;
  select s.capture_rate into v_cr from public.pokehub_species s where s.id = v_sp;
  v_tier := case when v_cr >= 190 then 1 when v_cr >= 90 then 2 when v_cr >= 45 then 3 else 4 end;
  v_sh := random() < case p_rod when 'super' then 1.0 / 128 when 'good' then 1.0 / 200 else 1.0 / 256 end;

  update public.pokehub_fishing x set cast_at = now(), rod = p_rod, species = v_sp, shiny = v_sh, tier = v_tier,
    casts = x.casts + 1, updated_at = now()
  where x.profile_id = p_profile returning * into f;
  return public.pokehub_fish_json(f) || jsonb_build_object('tier', v_tier, 'rod', p_rod);
end $$;

-- fim do lançamento: p_ok = puxou até o fim. Cada lançamento fecha uma vez só.
-- reason: null (pescou), 'escapou', 'sem_linha' (não lançou ou passou de 5 min), 'rapido' (< 3 s), 'limite'
create or replace function public.pokehub_fish_end(p_profile uuid, p_secret text, p_ok boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare f public.pokehub_fishing; v_id bigint; v_new boolean := false; v_why text := null; v_sp int; v_sh boolean; v_coins int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  f := public.pokehub_fish_lock(p_profile);
  v_sp := f.species; v_sh := f.shiny;
  if f.cast_at is null or now() - f.cast_at > interval '5 minutes' then v_why := 'sem_linha';
  elsif now() - f.cast_at < interval '3 seconds' then v_why := 'rapido';
  elsif not coalesce(p_ok, false) then v_why := 'escapou';
  elsif f.caught_today >= 15 then v_why := 'limite';
  else
    v_new := not exists (select 1 from public.pokehub_catches c where c.profile_id = p_profile and c.species = v_sp);
    perform set_config('pokehub.origin', 'pesca', true);
    insert into public.pokehub_catches (profile_id, species, shiny) values (p_profile, v_sp, v_sh) returning id into v_id;
    perform set_config('pokehub.origin', '', true);
    update public.pokehub_fishing x set caught_today = x.caught_today + 1, caught = x.caught + 1, best_tier = greatest(x.best_tier, x.tier),
      last_species = v_sp, last_shiny = v_sh where x.profile_id = p_profile;
  end if;
  update public.pokehub_fishing x set cast_at = null, species = null, shiny = false, updated_at = now()
  where x.profile_id = p_profile returning * into f;
  select w.coins into v_coins from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_fish_json(f) || jsonb_build_object('reason', v_why, 'catch_id', v_id, 'is_new', v_new, 'coins', v_coins,
    'species', case when v_why is null or v_why = 'escapou' then v_sp end, 'shiny', case when v_why is null then v_sh else false end);
end $$;

revoke all on function public.pokehub_fish_state(uuid, text) from public;
revoke all on function public.pokehub_fish_cast(uuid, text, text) from public;
revoke all on function public.pokehub_fish_end(uuid, text, boolean) from public;
grant execute on function public.pokehub_fish_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_fish_cast(uuid, text, text) to anon, authenticated;
grant execute on function public.pokehub_fish_end(uuid, text, boolean) to anon, authenticated;

notify pgrst, 'reload schema';
