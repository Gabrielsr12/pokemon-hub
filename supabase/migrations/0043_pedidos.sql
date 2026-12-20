-- v61 (2026-12-20): Pedidos dos moradores. Rode depois da 0042. Pode rodar de novo sem problema.
-- Para desfazer: supabase/desfazer/0043_pedidos_desfazer.sql.
--
-- Todo dia (meia-noite de Brasília) 3 moradores da Vila Aurora fazem um pedido ao jogador. O servidor sorteia e confere:
--   'mostrar' : ter no PC um Pokémon da espécie pedida (comum, das gerações 1 e 2)  -> 150 PokéMoedas
--   'nivel'   : ter um Pokémon no nível pedido ou acima (15, 20 ou 25)              -> 120 PokéMoedas
--   'dar'     : entregar itens da Bolsa (Fruta Oran ou Poção); os itens saem da Bolsa -> 130 PokéMoedas
-- Atender os 3 pedidos do dia dá mais 1 Ultra Ball. Mostrar não tira o Pokémon do jogador.

create table if not exists public.pokehub_requests (
  profile_id uuid not null references public.pokehub_profiles(id) on delete cascade,
  day date not null,
  slot int not null check (slot between 1 and 3),
  npc text not null,
  kind text not null check (kind in ('mostrar', 'nivel', 'dar')),
  arg text not null,
  qty int not null default 1,
  reward int not null,
  done_at timestamptz,
  primary key (profile_id, day, slot)
);
alter table public.pokehub_requests enable row level security;
revoke all on public.pokehub_requests from anon, authenticated;

-- moradores que fazem pedidos (o rosto do mapa; o site mostra o nome e a fala)
create or replace function public.pokehub_req_npcs()
returns text[] language sql immutable set search_path = '' as $$
  select array['gentleman','scientistf','pokemaniac','scientist','psychicf','beauty','acetrainerf','blackbelt','fisherman','hiker','picnicker','backpacker','camper','youngster'];
$$;
revoke all on function public.pokehub_req_npcs() from public, anon, authenticated;

-- cria os 3 pedidos do dia (se ainda não existem) e devolve o estado
create or replace function public.pokehub_req_json(p_profile uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_day date := (now() at time zone 'America/Sao_Paulo')::date; v_npcs text[]; i int; k text; a text; q int; rw int; v_list jsonb; v_bonus boolean;
begin
  if not exists (select 1 from public.pokehub_requests r where r.profile_id = p_profile and r.day = v_day) then
    select array_agg(n order by random()) into v_npcs from unnest(public.pokehub_req_npcs()) n;
    for i in 1..3 loop
      k := (array['mostrar', 'nivel', 'dar'])[1 + floor(random() * 3)::int];
      if i = 1 then k := 'mostrar'; end if;          -- sempre ao menos um "mostre um Pokémon"
      q := 1;
      if k = 'mostrar' then
        select s.id::text into a from public.pokehub_species s where s.id <= 251 and s.capture_rate >= 120 and not s.legendary and not s.mythical order by random() limit 1;
        rw := 150;
      elsif k = 'nivel' then
        a := (array['15', '20', '25'])[1 + floor(random() * 3)::int]; rw := 120;
      else
        a := (array['oran', 'potion'])[1 + floor(random() * 2)::int]; q := case when a = 'oran' then 2 else 1 end; rw := 130;
      end if;
      insert into public.pokehub_requests (profile_id, day, slot, npc, kind, arg, qty, reward) values (p_profile, v_day, i, v_npcs[i], k, a, q, rw)
      on conflict do nothing;
    end loop;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('slot', r.slot, 'npc', r.npc, 'kind', r.kind, 'arg', r.arg, 'qty', r.qty, 'reward', r.reward,
      'done', r.done_at is not null,
      'ok', case when r.done_at is not null then true
                 when r.kind = 'mostrar' then exists (select 1 from public.pokehub_catches c where c.profile_id = p_profile and c.species = r.arg::int)
                 when r.kind = 'nivel' then exists (select 1 from public.pokehub_catches c where c.profile_id = p_profile and c.level >= r.arg::int)
                 else coalesce((select case r.arg when 'oran' then b.oran else b.potion end from public.pokehub_bag b where b.profile_id = p_profile), 0) >= r.qty end)
    order by r.slot), '[]'::jsonb), bool_and(r.done_at is not null)
    into v_list, v_bonus from public.pokehub_requests r where r.profile_id = p_profile and r.day = v_day;
  return jsonb_build_object('day', v_day, 'list', v_list, 'all_done', coalesce(v_bonus, false), 'next_at', public.pokehub_br_next(), 'server_now', now());
end $$;
revoke all on function public.pokehub_req_json(uuid) from public, anon, authenticated;

create or replace function public.pokehub_requests_state(p_profile uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  return public.pokehub_req_json(p_profile);
end $$;

-- atende o pedido p_slot de hoje. reason: null (pagou), 'feito', 'falta' (ainda não tem o que foi pedido)
create or replace function public.pokehub_request_done(p_profile uuid, p_secret text, p_slot int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_day date := (now() at time zone 'America/Sao_Paulo')::date; r public.pokehub_requests; v_ok boolean; v_got jsonb; v_bonus jsonb := null; v_coins int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  perform public.pokehub_req_json(p_profile);
  perform public.pokehub_wallet_lock(p_profile);
  select * into r from public.pokehub_requests x where x.profile_id = p_profile and x.day = v_day and x.slot = p_slot for update;
  if r.profile_id is null then raise exception 'pedido inexistente' using errcode = 'P0001'; end if;
  if r.done_at is not null then return public.pokehub_req_json(p_profile) || jsonb_build_object('reason', 'feito'); end if;
  if r.kind = 'mostrar' then
    v_ok := exists (select 1 from public.pokehub_catches c where c.profile_id = p_profile and c.species = r.arg::int);
  elsif r.kind = 'nivel' then
    v_ok := exists (select 1 from public.pokehub_catches c where c.profile_id = p_profile and c.level >= r.arg::int);
  else
    insert into public.pokehub_bag (profile_id) values (p_profile) on conflict (profile_id) do nothing;
    if r.arg = 'oran' then
      update public.pokehub_bag b set oran = b.oran - r.qty, updated_at = now() where b.profile_id = p_profile and b.oran >= r.qty;
    else
      update public.pokehub_bag b set potion = b.potion - r.qty, updated_at = now() where b.profile_id = p_profile and b.potion >= r.qty;
    end if;
    v_ok := found;
  end if;
  if not v_ok then return public.pokehub_req_json(p_profile) || jsonb_build_object('reason', 'falta'); end if;
  update public.pokehub_requests x set done_at = now() where x.profile_id = p_profile and x.day = v_day and x.slot = p_slot;
  v_got := jsonb_build_array(public.pokehub_give(p_profile, 'coins', r.reward));
  if not exists (select 1 from public.pokehub_requests x where x.profile_id = p_profile and x.day = v_day and x.done_at is null) then
    v_bonus := public.pokehub_give(p_profile, 'ultra', 1); v_got := v_got || jsonb_build_array(v_bonus);
  end if;
  select w.coins into v_coins from public.pokehub_wallet w where w.profile_id = p_profile;
  return public.pokehub_req_json(p_profile) || jsonb_build_object('reason', null, 'slot', p_slot, 'got', v_got, 'bonus', v_bonus is not null, 'coins', v_coins);
end $$;

revoke all on function public.pokehub_requests_state(uuid, text) from public;
revoke all on function public.pokehub_request_done(uuid, text, int) from public;
grant execute on function public.pokehub_requests_state(uuid, text) to anon, authenticated;
grant execute on function public.pokehub_request_done(uuid, text, int) to anon, authenticated;

notify pgrst, 'reload schema';
