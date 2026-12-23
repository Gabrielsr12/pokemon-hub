-- v96 (2026-12-23): Megabola (pedido do Gabriel). Visual da Park Ball, 80% de captura, comprada com Diamantes, até 10 na bolsa.
-- Rode depois da 0063. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0064_megabola_desfazer.sql.
--
-- Ela tem lugar próprio: não ocupa espaço do Cinto de Bolas e não conta na recarga grátis de 12 h.
-- Não aparece em moitas, prêmios nem drops, e não se vende. O Jardim (automático) nunca gasta Megabolas.
-- Para mudar o preço ou a chance, edite pokehub_mega_price / pokehub_mega_chance (e PRICE.mega em market.js).

alter table public.pokehub_balls add column if not exists mega int not null default 0;
alter table public.pokehub_balls drop constraint if exists pokehub_balls_mega_check;
alter table public.pokehub_balls add constraint pokehub_balls_mega_check check (mega between 0 and 10);

create or replace function public.pokehub_mega_price() returns int language sql immutable set search_path = '' as $$ select 3 $$;
create or replace function public.pokehub_mega_chance() returns double precision language sql immutable set search_path = '' as $$ select 0.80::double precision $$;
revoke all on function public.pokehub_mega_price() from public, anon, authenticated;
revoke all on function public.pokehub_mega_chance() from public, anon, authenticated;

-- compra com Diamantes. Erros: 'quantidade invalida', 'bolsa cheia' (hint = quantas cabem), 'sem diamantes' (hint = saldo)
create or replace function public.pokehub_mega_buy(p_profile uuid, p_secret text, p_qty int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare w public.pokehub_wallet; v_m int; v_cost int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_qty is null or p_qty < 1 or p_qty > 10 then raise exception 'quantidade invalida' using errcode = '22023'; end if;
  insert into public.pokehub_balls (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select b.mega into v_m from public.pokehub_balls b where b.profile_id = p_profile for update;
  if v_m + p_qty > 10 then raise exception 'bolsa cheia' using errcode = 'P0001', hint = (10 - v_m)::text; end if;
  w := public.pokehub_wallet_lock(p_profile);
  v_cost := public.pokehub_mega_price() * p_qty;
  if w.diamonds < v_cost then raise exception 'sem diamantes' using errcode = 'P0001', hint = w.diamonds::text; end if;
  update public.pokehub_wallet x set diamonds = x.diamonds - v_cost, updated_at = now()
  where x.profile_id = p_profile returning x.diamonds into w.diamonds;
  update public.pokehub_balls b set mega = b.mega + p_qty where b.profile_id = p_profile returning b.mega into v_m;
  return jsonb_build_object('mega', v_m, 'diamonds', w.diamonds, 'cost', v_cost);
end $$;
revoke all on function public.pokehub_mega_buy(uuid, text, int) from public;
grant execute on function public.pokehub_mega_buy(uuid, text, int) to anon, authenticated;

-- o estado da bolsa ganha a coluna mega (a lista de colunas mudou, por isso o drop)
drop function if exists public.pokehub_safari_state(uuid, text);
CREATE OR REPLACE FUNCTION public.pokehub_safari_state(p_profile uuid, p_secret text)
 RETURNS TABLE(balls integer, great integer, ultra integer, refill_at timestamp with time zone, server_now timestamp with time zone, candy integer, enc_species integer, enc_shiny boolean, enc_candy integer, mega integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
#variable_conflict use_column
declare v_b int; v_g int; v_u int; v_r timestamptz; v_c int; v_m int; e public.pokehub_encounter;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  insert into public.pokehub_balls as b (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select b.balls, b.great, b.ultra, b.refill_at, b.candy, b.mega into v_b, v_g, v_u, v_r, v_c, v_m from public.pokehub_balls b where b.profile_id = p_profile;
  if v_b + v_g + v_u = 0 and v_r is not null and v_r <= now() then
    update public.pokehub_balls b set balls = 30, great = 0, ultra = 0, refill_at = null where b.profile_id = p_profile;
    v_b := 30; v_g := 0; v_u := 0; v_r := null;
  end if;
  select * into e from public.pokehub_encounter x where x.profile_id = p_profile and x.species is not null
    and x.started_at > now() - interval '30 minutes';
  return query select v_b, v_g, v_u, v_r, now(), v_c, e.species, coalesce(e.shiny, false), coalesce(e.candy, 0), v_m;
end $$;
revoke all on function public.pokehub_safari_state(uuid, text) from public;
grant execute on function public.pokehub_safari_state(uuid, text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.pokehub_safari_encounter(p_profile uuid, p_secret text)
 RETURNS TABLE(species integer, shiny boolean, item text, balls integer, great integer, ultra integer, candy integer, refill_at timestamp with time zone, server_now timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
#variable_conflict use_column
declare
  v_b int; v_g int; v_u int; v_r timestamptz; v_c int; v_m int; v_item text; v_roll double precision; v_bag public.pokehub_bag;
  v_sp int; v_cr int; v_sh boolean; v_pick double precision := random(); e public.pokehub_encounter;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  insert into public.pokehub_balls as b (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select b.balls, b.great, b.ultra, b.refill_at, b.candy, b.mega into v_b, v_g, v_u, v_r, v_c, v_m
    from public.pokehub_balls b where b.profile_id = p_profile for update;
  if v_b + v_g + v_u = 0 and v_r is not null and v_r <= now() then
    v_b := 30; v_g := 0; v_u := 0; v_r := null;
    update public.pokehub_balls b set balls = 30, great = 0, ultra = 0, refill_at = null where b.profile_id = p_profile;
  end if;
  -- só com Megabolas ainda dá para mexer na moita (a bola da moita nunca é gasta)
  if v_b + v_g + v_u <= 0 and v_m <= 0 then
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

  -- bola na moita (0005): só com espaço na bolsa. Sem bolas comuns não vem, para não cancelar a recarga grátis
  if v_b + v_g + v_u > 0 and v_b + v_g + v_u < public.pokehub_storage_cap(p_profile, 'balls') and random() < 0.24 then
    v_roll := random();
    v_item := case when v_roll < 0.70 then 'poke' when v_roll < 0.92 then 'great' else 'ultra' end;
    if v_item = 'poke' then v_b := v_b + 1; elsif v_item = 'great' then v_g := v_g + 1; else v_u := v_u + 1; end if;
    update public.pokehub_balls b set balls = v_b, great = v_g, ultra = v_u, refill_at = null, items = b.items + 1
    where b.profile_id = p_profile;
    return query select null::int, false, v_item, v_b, v_g, v_u, v_c, null::timestamptz, now(); return;
  end if;

  -- item de batalha na moita (0008), se ainda cabe aquele item (10 + Mochila de Batalha)
  if random() < 0.12 then
    v_roll := random();
    v_item := case when v_roll < 0.35 then 'oran' when v_roll < 0.55 then 'sitrus' when v_roll < 0.80 then 'potion'
                   when v_roll < 0.93 then 'superpotion' else 'revive' end;
    v_bag := public.pokehub_bag_lock(p_profile);
    if public.pokehub_bag_qty(v_bag, v_item) < public.pokehub_storage_cap(p_profile, 'items') then
      perform public.pokehub_bag_add(p_profile, v_item, 1);
      update public.pokehub_bag x set found = x.found + 1 where x.profile_id = p_profile;
      update public.pokehub_balls b set items = b.items + 1 where b.profile_id = p_profile;
      return query select null::int, false, v_item, v_b, v_g, v_u, v_c, v_r, now(); return;
    end if;
    v_item := null;
  end if;

  -- doces na moita (8%): +3, se couber
  if v_c + 3 <= public.pokehub_storage_cap(p_profile, 'candy') and random() < 0.08 then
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
  v_id bigint := null; v_new boolean := false; v_cnt int; v_drop text := null; v_roll double precision; v_c int; v_m int; v_bag public.pokehub_bag;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if v_ball not in ('poke', 'great', 'ultra', 'mega') then v_ball := 'poke'; end if;
  select * into e from public.pokehub_encounter x where x.profile_id = p_profile for update;
  if e.species is null or e.started_at <= now() - interval '30 minutes' then raise exception 'sem encontro' using errcode = 'P0001'; end if;
  select b.balls, b.great, b.ultra, b.refill_at, b.candy, b.mega into v_b, v_g, v_u, v_r, v_c, v_m from public.pokehub_balls b where b.profile_id = p_profile for update;
  if v_b + v_g + v_u = 0 and v_r is not null and v_r <= now() then v_b := 30; v_g := 0; v_u := 0; v_r := null; end if;
  -- a Megabola só sai quando foi escolhida: nunca substitui uma bola comum que acabou, nem o contrário
  if v_ball = 'mega' and v_m <= 0 then raise exception 'sem megabola' using errcode = 'P0001'; end if;
  if v_ball <> 'mega' and v_b + v_g + v_u <= 0 then raise exception 'sem bolas' using errcode = 'P0001'; end if;
  if (v_ball = 'poke' and v_b = 0) or (v_ball = 'great' and v_g = 0) or (v_ball = 'ultra' and v_u = 0) then
    v_ball := case when v_b > 0 then 'poke' when v_g > 0 then 'great' else 'ultra' end;
  end if;

  v_p := 1.35 * (0.04 + 0.21 * e.capture_rate / 255.0)
       * case v_ball when 'great' then 1.5 when 'ultra' then 2.0 else 1.0 end
       * case e.candy when 1 then 1.3 when 2 then 1.6 when 3 then 2.0 else 1.0 end
       * case v_q when 1 then 1.1 when 2 then 1.2 else 1.0 end;
  -- Megabola: 80% com qualquer Pokémon, sem depender de doces nem do arremesso
  if v_ball = 'mega' then v_p := public.pokehub_mega_chance(); end if;
  -- brilhante: sempre fica na bola
  v_ok := e.shiny or random() < least(0.95, v_p);
  v_shk := case when v_ok then 3 else floor(random() * 3)::int end;
  if not v_ok then
    v_run := random() < (0.05 + 0.10 * (1 - e.capture_rate / 255.0)) * (1 - 0.2 * e.candy);
  end if;

  if v_ball = 'mega' then v_m := v_m - 1; elsif v_ball = 'poke' then v_b := v_b - 1; elsif v_ball = 'great' then v_g := v_g - 1; else v_u := v_u - 1; end if;
  if v_ball <> 'mega' and v_b + v_g + v_u = 0 then v_r := now() + interval '12 hours'; end if;

  -- drop: o Pokémon capturado estava segurando um item
  if v_ok and (e.shiny or random() < 0.30) then
    v_roll := random();
    v_drop := case when v_roll < 0.25 then 'oran' when v_roll < 0.45 then 'potion' when v_roll < 0.60 then 'sitrus'
                   when v_roll < 0.75 then 'candy' when v_roll < 0.85 then 'superpotion' when v_roll < 0.92 then 'great'
                   when v_roll < 0.97 then 'revive' else 'ultra' end;
    if v_drop = 'candy' then
      if v_c + 2 <= public.pokehub_storage_cap(p_profile, 'candy') then v_c := v_c + 2; else v_drop := null; end if;
    elsif v_drop in ('great', 'ultra') then
      if v_b + v_g + v_u < public.pokehub_storage_cap(p_profile, 'balls') then
        if v_drop = 'great' then v_g := v_g + 1; else v_u := v_u + 1; end if; v_r := null;
      else v_drop := null; end if;
    else
      v_bag := public.pokehub_bag_lock(p_profile);
      if public.pokehub_bag_qty(v_bag, v_drop) < public.pokehub_storage_cap(p_profile, 'items') then perform public.pokehub_bag_add(p_profile, v_drop, 1);
      else v_drop := null; end if;
    end if;
  end if;

  update public.pokehub_balls b set balls = v_b, great = v_g, ultra = v_u, refill_at = v_r, candy = v_c, mega = v_m,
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

notify pgrst, 'reload schema';
