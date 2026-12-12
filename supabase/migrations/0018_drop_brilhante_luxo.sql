-- POKE HUB: drop na captura, brilhante garantido e loja PokéLuxo (dezembro de 2026)
-- Rode no SQL Editor depois do 0017. Pode ser rodado de novo sem problema.
--
--   1) Brilhante: na tela de captura, um Pokémon brilhante sempre fica na bola, já na primeira
--      (qualquer bola, sem doce). Decidido aqui no banco, não no navegador.
--   2) Drop: todo Pokémon capturado pode estar segurando um item (30%; brilhante: sempre).
--      Sorteio: Oran 25%, Potion 20%, Sitrus 15%, Doces +2 15%, Super Potion 10%, Great Ball 7%,
--      Revive 5%, Ultra Ball 3%. Se não couber (Bag 10 de cada, 50 doces, 30 bolas), não vem nada.
--      pokehub_safari_catch agora devolve drop (nome do item ou null) e candy (doces depois do drop).
--   3) PokéLuxo: troca um Pokémon do PC + muitas PokéMoedas pela versão com roupa da mesma espécie.
--      O Pokémon trocado continua no PC (mesmo apelido, amizade e lugar no time), agora com a roupa
--      (coluna form). Brilhantes não podem ser trocados (as roupas não têm versão brilhante).
--      Catálogo e preços em pokehub_luxo_item; troca em pokehub_luxo_trade.

-- 1) roupa do Pokémon no PC --------------------------------------------------------------------------
alter table public.pokehub_catches add column if not exists form text;

-- catálogo da PokéLuxo (espécie e preço de cada roupa). Sprites: PokeAPI/sprites (pasta pokemon/<spr>.png)
create or replace function public.pokehub_luxo_item(p_form text)
returns table (species int, price int)
language sql immutable set search_path = '' as $$
  select x.species, x.price from (values
    ('rock-star', 25, 6000), ('belle', 25, 6000), ('pop-star', 25, 6000), ('phd', 25, 6000), ('libre', 25, 6000), ('cosplay', 25, 6000),
    ('original-cap', 25, 10000), ('hoenn-cap', 25, 10000), ('sinnoh-cap', 25, 10000), ('unova-cap', 25, 10000),
    ('kalos-cap', 25, 10000), ('alola-cap', 25, 10000), ('partner-cap', 25, 10000), ('world-cap', 25, 15000),
    ('heart', 676, 4000), ('star', 676, 4000), ('diamond', 676, 4000), ('debutante', 676, 4000), ('matron', 676, 4000),
    ('dandy', 676, 4000), ('la-reine', 676, 4000), ('kabuki', 676, 4000), ('pharaoh', 676, 4000)
  ) as x(form, species, price) where x.form = p_form
$$;

alter table public.pokehub_catches drop constraint if exists pokehub_catches_form_check;
alter table public.pokehub_catches add constraint pokehub_catches_form_check
  check (form is null or form in ('rock-star','belle','pop-star','phd','libre','cosplay','original-cap','hoenn-cap','sinnoh-cap',
    'unova-cap','kalos-cap','alola-cap','partner-cap','world-cap','heart','star','diamond','debutante','matron','dandy','la-reine','kabuki','pharaoh'));

-- 2) lançar a bola no Pokémon do encontro (0016 + brilhante garantido + drop) ------------------------
drop function if exists public.pokehub_safari_catch(uuid, text, text, int);
create function public.pokehub_safari_catch(p_profile uuid, p_secret text, p_ball text default 'poke', p_quality int default 0)
returns table (species int, shiny boolean, caught boolean, shakes int, fled boolean, balls int, great int, ultra int,
               refill_at timestamptz, catch_id bigint, is_new boolean, used text, server_now timestamptz, drop text, candy int)
language plpgsql security definer set search_path = '' as $$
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

-- 3) PokéLuxo: Pokémon do PC + PokéMoedas -> mesma espécie com roupa ---------------------------------
drop function if exists public.pokehub_luxo_trade(uuid, text, bigint, text);
create function public.pokehub_luxo_trade(p_profile uuid, p_secret text, p_catch bigint, p_form text)
returns table (coins int, catch_id bigint, form text, price int)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare it record; c public.pokehub_catches; w public.pokehub_wallet;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into it from public.pokehub_luxo_item(p_form);
  if it.species is null then raise exception 'roupa invalida' using errcode = '22023'; end if;
  select * into c from public.pokehub_catches x where x.id = p_catch and x.profile_id = p_profile for update;
  if c.id is null then raise exception 'pokemon nao encontrado' using errcode = 'P0001'; end if;
  if c.species <> it.species then raise exception 'especie errada' using errcode = 'P0001'; end if;
  if c.form is not null then raise exception 'ja tem roupa' using errcode = 'P0001'; end if;
  if c.shiny then raise exception 'brilhante' using errcode = 'P0001'; end if;
  w := public.pokehub_wallet_lock(p_profile);
  if w.coins < it.price then raise exception 'moedas insuficientes' using errcode = 'P0001', hint = w.coins::text; end if;
  update public.pokehub_wallet x set coins = x.coins - it.price, spent = x.spent + it.price, updated_at = now()
  where x.profile_id = p_profile returning x.coins into w.coins;
  update public.pokehub_catches x set form = p_form where x.id = p_catch;
  return query select w.coins, p_catch, p_form, it.price;
end $$;

revoke all on function public.pokehub_safari_catch(uuid, text, text, int) from public;
grant execute on function public.pokehub_safari_catch(uuid, text, text, int) to anon, authenticated;
revoke all on function public.pokehub_luxo_trade(uuid, text, bigint, text) from public;
grant execute on function public.pokehub_luxo_trade(uuid, text, bigint, text) to anon, authenticated;
grant execute on function public.pokehub_luxo_item(text) to anon, authenticated;
