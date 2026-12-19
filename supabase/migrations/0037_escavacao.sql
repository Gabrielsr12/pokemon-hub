-- v43 (2026-12-19): Escavação e fósseis (ideia das escavações subterrâneas de Sinnoh e dos fósseis de todas as regiões,
-- com regras próprias). Rode depois da 0036. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0037_escavacao_desfazer.sql.
--
-- Até 3 escavações por dia (meia-noite de Brasília; a escavação conta quando começa). O servidor esconde 3 ou 4 tesouros numa parede de 12 x 8 casas
-- (no máximo 1 fóssil por parede) e devolve onde eles estão para o site desenhar. Cada escavação precisa durar pelo menos 20 s
-- e vale por 30 minutos. O site manda quais tesouros ficaram totalmente à mostra; cada um é pago uma vez:
--   fóssil  -> guardado em pokehub_fossil; no Laboratório ele revive como Pokémon de nível 20 (1 em 64 brilhante);
--   pedra   -> +1 na bolsa de pedras (pokehub_inventory); com 99 vira 250 PokéMoedas;
--   tesouro -> PokéMoedas (Pepita 150, Pérola Grande 100, Osso Raro 120, Pedaço de Estrela 60, Pérola 40, Pó Estelar 30, Escama 25).

create table if not exists public.pokehub_dig (
  profile_id uuid primary key references public.pokehub_profiles(id) on delete cascade,
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  digs_today int not null default 0,
  started_at timestamptz,
  items jsonb,
  total_digs int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.pokehub_dig enable row level security;
revoke all on public.pokehub_dig from anon, authenticated;

create table if not exists public.pokehub_fossil (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  code text not null,
  qty int not null default 0 check (qty between 0 and 99),
  revived int not null default 0,
  primary key (profile_id, code)
);
alter table public.pokehub_fossil enable row level security;
revoke all on public.pokehub_fossil from anon, authenticated;

-- fóssil -> espécie que revive
create or replace function public.pokehub_fossil_species(p_code text)
returns int language sql immutable set search_path = '' as $$
  select case p_code when 'helix-fossil' then 138 when 'dome-fossil' then 140 when 'old-amber' then 142 when 'root-fossil' then 345
    when 'claw-fossil' then 347 when 'skull-fossil' then 408 when 'armor-fossil' then 410 when 'cover-fossil' then 564
    when 'plume-fossil' then 566 when 'jaw-fossil' then 696 when 'sail-fossil' then 698 end;
$$;

create or replace function public.pokehub_dig_lock(p_profile uuid)
returns public.pokehub_dig language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_dig; v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into public.pokehub_dig (profile_id) values (p_profile) on conflict (profile_id) do nothing;
  select * into r from public.pokehub_dig x where x.profile_id = p_profile for update;
  if r.day <> v_day then
    update public.pokehub_dig x set day = v_day, digs_today = 0 where x.profile_id = p_profile returning * into r;
  end if;
  return r;
end $$;
revoke all on function public.pokehub_dig_lock(uuid) from public, anon, authenticated;

create or replace function public.pokehub_dig_json(p_profile uuid, r public.pokehub_dig)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('digs_today', r.digs_today, 'day_limit', 3, 'total_digs', r.total_digs, 'next_reset', public.pokehub_br_next(),
    'fossils', coalesce((select jsonb_agg(jsonb_build_object('code', f.code, 'qty', f.qty, 'revived', f.revived, 'species', public.pokehub_fossil_species(f.code)) order by f.code)
                         from public.pokehub_fossil f where f.profile_id = p_profile and (f.qty > 0 or f.revived > 0)), '[]'::jsonb));
$$;
revoke all on function public.pokehub_dig_json(uuid, public.pokehub_dig) from public, anon, authenticated;

create or replace function public.pokehub_dig_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_dig_json(p_profile, public.pokehub_dig_lock(p_profile));
end $$;

-- sorteia um tesouro: kind, code, w, h, v (moedas do tesouro)
create or replace function public.pokehub_dig_pick(p_fossil_ok boolean)
returns jsonb language plpgsql volatile set search_path = '' as $$
declare v_r float := random(); v_c text;
begin
  if p_fossil_ok and v_r < 0.30 then
    v_c := (array['helix-fossil','dome-fossil','old-amber','root-fossil','claw-fossil','skull-fossil','armor-fossil','cover-fossil','plume-fossil','jaw-fossil','sail-fossil'])[1 + floor(random() * 11)::int];
    return jsonb_build_object('k', 'fossil', 'code', v_c, 'w', 3, 'h', 3, 'v', 0);
  elsif v_r < 0.55 then
    v_c := (array['fire-stone','water-stone','thunder-stone','leaf-stone','moon-stone','sun-stone','shiny-stone','dusk-stone','dawn-stone','ice-stone'])[1 + floor(random() * 10)::int];
    return jsonb_build_object('k', 'stone', 'code', v_c, 'w', 2, 'h', 2, 'v', 0);
  end if;
  v_r := random();
  return case
    when v_r < 0.12 then jsonb_build_object('k', 'coin', 'code', 'nugget', 'w', 2, 'h', 2, 'v', 150)
    when v_r < 0.26 then jsonb_build_object('k', 'coin', 'code', 'big-pearl', 'w', 2, 'h', 2, 'v', 100)
    when v_r < 0.36 then jsonb_build_object('k', 'coin', 'code', 'rare-bone', 'w', 3, 'h', 1, 'v', 120)
    when v_r < 0.52 then jsonb_build_object('k', 'coin', 'code', 'star-piece', 'w', 1, 'h', 1, 'v', 60)
    when v_r < 0.70 then jsonb_build_object('k', 'coin', 'code', 'pearl', 'w', 1, 'h', 1, 'v', 40)
    when v_r < 0.86 then jsonb_build_object('k', 'coin', 'code', 'stardust', 'w', 1, 'h', 1, 'v', 30)
    else jsonb_build_object('k', 'coin', 'code', 'heart-scale', 'w', 1, 'h', 1, 'v', 25) end;
end $$;
revoke all on function public.pokehub_dig_pick(boolean) from public, anon, authenticated;

create or replace function public.pokehub_dig_start(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_dig; v_items jsonb := '[]'::jsonb; v_it jsonb; v_n int; v_try int; v_x int; v_y int; v_ok boolean;
  v_fossil boolean := false; v_used boolean[] := array_fill(false, array[96]); i int; a int; b int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_dig_lock(p_profile);
  if r.digs_today >= 3 then raise exception 'limite do dia' using errcode = 'P0001'; end if;
  v_n := 3 + (random() < 0.5)::int;
  for i in 1 .. v_n loop
    v_it := public.pokehub_dig_pick(not v_fossil);
    v_ok := false; v_try := 0;
    while not v_ok and v_try < 60 loop
      v_try := v_try + 1;
      v_x := floor(random() * (13 - (v_it->>'w')::int))::int;
      v_y := floor(random() * (9 - (v_it->>'h')::int))::int;
      v_ok := true;
      for a in 0 .. (v_it->>'w')::int - 1 loop for b in 0 .. (v_it->>'h')::int - 1 loop
        if v_used[1 + (v_y + b) * 12 + v_x + a] then v_ok := false; end if;
      end loop; end loop;
    end loop;
    if v_ok then
      for a in 0 .. (v_it->>'w')::int - 1 loop for b in 0 .. (v_it->>'h')::int - 1 loop
        v_used[1 + (v_y + b) * 12 + v_x + a] := true;
      end loop; end loop;
      if v_it->>'k' = 'fossil' then v_fossil := true; end if;
      v_items := v_items || jsonb_build_array(v_it || jsonb_build_object('x', v_x, 'y', v_y));
    end if;
  end loop;
  -- a escavação conta no começo (sortear de novo a parede gasta uma escavação do dia)
  update public.pokehub_dig x set started_at = now(), items = v_items, digs_today = x.digs_today + 1, total_digs = x.total_digs + 1, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  return public.pokehub_dig_json(p_profile, r) || jsonb_build_object('items', v_items);
end $$;

-- reason: null (valeu), 'sem_escavacao', 'rapido' (< 20 s)
create or replace function public.pokehub_dig_end(p_profile uuid, p_secret text, p_found int[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pokehub_dig; v_it jsonb; v_got jsonb := '[]'::jsonb; v_coins int := 0; v_g jsonb; v_q int; i int; v_wallet int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  r := public.pokehub_dig_lock(p_profile);
  if r.started_at is null or r.items is null or now() - r.started_at > interval '30 minutes' then
    return public.pokehub_dig_json(p_profile, r) || jsonb_build_object('reason', 'sem_escavacao', 'got', '[]'::jsonb, 'coins_gained', 0);
  end if;
  if now() - r.started_at < interval '20 seconds' then
    update public.pokehub_dig x set started_at = null, items = null where x.profile_id = p_profile returning * into r;
    return public.pokehub_dig_json(p_profile, r) || jsonb_build_object('reason', 'rapido', 'got', '[]'::jsonb, 'coins_gained', 0);
  end if;
  for i in select distinct unnest(coalesce(p_found, '{}'::int[])) loop
    if i < 0 or i >= jsonb_array_length(r.items) then continue; end if;
    v_it := r.items -> i;
    if v_it->>'k' = 'fossil' then
      insert into public.pokehub_fossil as f (profile_id, code, qty) values (p_profile, v_it->>'code', 1)
      on conflict (profile_id, code) do update set qty = least(99, f.qty + 1);
    elsif v_it->>'k' = 'stone' then
      select coalesce((select n.qty from public.pokehub_inventory n where n.profile_id = p_profile and n.item = v_it->>'code'), 0) into v_q;
      if v_q >= 99 then v_coins := v_coins + 250; v_it := v_it || jsonb_build_object('as_coins', 250);
      else
        insert into public.pokehub_inventory as n (profile_id, item, qty) values (p_profile, v_it->>'code', 1)
        on conflict (profile_id, item) do update set qty = n.qty + 1;
      end if;
    else
      v_coins := v_coins + (v_it->>'v')::int;
    end if;
    v_got := v_got || jsonb_build_array(v_it || jsonb_build_object('i', i));
  end loop;
  if v_coins > 0 then v_g := public.pokehub_give(p_profile, 'coins', v_coins); end if;
  update public.pokehub_dig x set started_at = null, items = null, updated_at = now()
  where x.profile_id = p_profile returning * into r;
  select w.coins into v_wallet from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_dig_json(p_profile, r) || jsonb_build_object('reason', null, 'got', v_got, 'coins_gained', v_coins, 'coins', v_wallet);
end $$;

-- Laboratório: o fóssil vira Pokémon de nível 20 no PC
create or replace function public.pokehub_fossil_revive(p_profile uuid, p_secret text, p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_sp int := public.pokehub_fossil_species(p_code); v_sh boolean := random() < 1.0 / 64; v_id bigint; v_q int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if v_sp is null then raise exception 'fossil invalido' using errcode = '22023'; end if;
  select f.qty into v_q from public.pokehub_fossil f where f.profile_id = p_profile and f.code = p_code for update;
  if coalesce(v_q, 0) < 1 then raise exception 'sem fossil' using errcode = 'P0001'; end if;
  update public.pokehub_fossil f set qty = f.qty - 1, revived = f.revived + 1 where f.profile_id = p_profile and f.code = p_code;
  insert into public.pokehub_catches (profile_id, species, shiny, level, origin) values (p_profile, v_sp, v_sh, 20, 'fossil') returning id into v_id;
  return public.pokehub_dig_json(p_profile, public.pokehub_dig_lock(p_profile))
    || jsonb_build_object('catch_id', v_id, 'species', v_sp, 'shiny', v_sh, 'level', 20, 'code', p_code);
end $$;

revoke all on function public.pokehub_fossil_species(text) from public;
grant execute on function public.pokehub_fossil_species(text) to anon, authenticated;
revoke all on function public.pokehub_dig_state(uuid, text) from public;
revoke all on function public.pokehub_dig_start(uuid, text) from public;
revoke all on function public.pokehub_dig_end(uuid, text, int[]) from public;
revoke all on function public.pokehub_fossil_revive(uuid, text, text) from public;
grant execute on function public.pokehub_dig_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_dig_start(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_dig_end(uuid, text, int[]) to anon, authenticated;
grant execute on function public.pokehub_fossil_revive(uuid, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
