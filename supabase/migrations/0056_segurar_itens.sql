-- v83 (2026-12-22): itens que cada Pokémon segura na batalha, comprados com PokéMoedas.
-- Rode depois da 0055. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0056_segurar_itens_desfazer.sql.
--
--   * Os itens entram no catálogo (kind 'held') e são comprados com pokehub_item_buy, como as pedras.
--   * pokehub_held_set tira 1 da bolsa e põe no Pokémon; o item que ele segurava volta para a bolsa. Item null = guardar.
--   * O item nunca gasta: os que se usam na luta (Faixa de Foco, Lum Berry...) voltam na luta seguinte.
--   * Pokémon solto ou trocado: o item volta para a bolsa do dono (de quem trocou), nunca se perde.
--   * pokehub_team_moves passa a dizer o item de cada um do time (duelo, treino, Raio X, Torre e história).
--   * O Market compra de volta pela metade do preço, como as pedras.

alter table public.pokehub_item_catalog drop constraint if exists pokehub_item_catalog_kind_check;
alter table public.pokehub_item_catalog add constraint pokehub_item_catalog_kind_check check (kind in ('stone', 'cord', 'tm', 'hm', 'rod', 'level', 'held'));

insert into public.pokehub_item_catalog (code, kind, move, price, compat) values
('leftovers','held',null,700,null), ('focus-sash','held',null,600,null), ('life-orb','held',null,900,null),
('choice-band','held',null,800,null), ('choice-specs','held',null,800,null), ('choice-scarf','held',null,800,null),
('assault-vest','held',null,700,null), ('rocky-helmet','held',null,600,null), ('expert-belt','held',null,600,null),
('weakness-policy','held',null,600,null), ('shell-bell','held',null,500,null), ('scope-lens','held',null,400,null),
('quick-claw','held',null,400,null), ('bright-powder','held',null,400,null), ('kings-rock','held',null,400,null),
('air-balloon','held',null,400,null), ('lum-berry','held',null,300,null), ('muscle-band','held',null,300,null), ('wise-glasses','held',null,300,null),
('silk-scarf','held',null,300,null), ('charcoal','held',null,300,null), ('mystic-water','held',null,300,null), ('magnet','held',null,300,null),
('miracle-seed','held',null,300,null), ('never-melt-ice','held',null,300,null), ('black-belt','held',null,300,null), ('poison-barb','held',null,300,null),
('soft-sand','held',null,300,null), ('sharp-beak','held',null,300,null), ('twisted-spoon','held',null,300,null), ('silver-powder','held',null,300,null),
('hard-stone','held',null,300,null), ('spell-tag','held',null,300,null), ('dragon-fang','held',null,300,null), ('black-glasses','held',null,300,null),
('metal-coat','held',null,300,null), ('fairy-feather','held',null,300,null)
on conflict (code) do update set kind = excluded.kind, price = excluded.price;

alter table public.pokehub_catches add column if not exists held text references public.pokehub_item_catalog(code);
create index if not exists pokehub_catches_held_idx on public.pokehub_catches (profile_id) where held is not null;
grant select (held) on public.pokehub_catches to anon, authenticated;

-- uso interno: devolve 1 item para a bolsa (se o perfil ainda existe)
create or replace function public.pokehub_held_return(p_profile uuid, p_item text)
returns void language sql security definer set search_path = '' as $$
  insert into public.pokehub_inventory as i (profile_id, item, qty)
  select p.id, p_item, 1 from public.pokehub_profiles p where p.id = p_profile
  on conflict (profile_id, item) do update set qty = least(99, i.qty + 1);
$$;
revoke all on function public.pokehub_held_return(uuid, text) from public, anon, authenticated;

-- p_item no Pokémon p_catch (null = guardar na bolsa). Erros: 'nao encontrado', 'item invalido', 'sem item'
create or replace function public.pokehub_held_set(p_profile uuid, p_secret text, p_catch bigint, p_item text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.pokehub_catches;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  select * into c from public.pokehub_catches x where x.id = p_catch and x.profile_id = p_profile for update;
  if c.id is null then raise exception 'nao encontrado' using errcode = 'P0001'; end if;
  if p_item is not null and not exists (select 1 from public.pokehub_item_catalog k where k.code = p_item and k.kind = 'held') then
    raise exception 'item invalido' using errcode = '22023';
  end if;
  if c.held is distinct from p_item then
    if p_item is not null and not public.pokehub_item_take(p_profile, p_item) then raise exception 'sem item' using errcode = 'P0001'; end if;
    if c.held is not null then perform public.pokehub_held_return(p_profile, c.held); end if;
    update public.pokehub_catches x set held = p_item where x.id = c.id;
  end if;
  return public.pokehub_items_json(p_profile) || jsonb_build_object('catch_id', c.id, 'held', p_item);
end $$;
revoke all on function public.pokehub_held_set(uuid, text, bigint, text) from public;
grant execute on function public.pokehub_held_set(uuid, text, bigint, text) to anon, authenticated;

-- solto ou trocado: o item volta para a bolsa de quem era o dono
create or replace function public.pokehub_held_back()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.held is not null then perform public.pokehub_held_return(old.profile_id, old.held); end if;
    return old;
  end if;
  if new.profile_id is distinct from old.profile_id and old.held is not null then
    perform public.pokehub_held_return(old.profile_id, old.held); new.held := null;
  end if;
  return new;
end $$;
revoke all on function public.pokehub_held_back() from public, anon, authenticated;
drop trigger if exists pokehub_held_back on public.pokehub_catches;
create trigger pokehub_held_back before delete or update of profile_id on public.pokehub_catches for each row execute function public.pokehub_held_back();

-- golpes e item do time (público, como o resto do time)
create or replace function public.pokehub_team_moves(p_profile uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'species', c.species, 'level', c.level, 'moves', c.moves, 'held', c.held) order by u.ord), '[]'::jsonb)
  from public.pokehub_teams t, unnest(t.catches) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid
  where t.profile_id = p_profile;
$$;

-- preço de venda de 1 unidade (null = não se vende): agora também os itens de segurar
create or replace function public.pokehub_sell_price(p_item text)
returns int language sql stable security definer set search_path = '' as $$
  select case p_item
    when 'poke' then 5 when 'great' then 25 when 'ultra' then 50 when 'candy' then 5
    when 'oran' then 10 when 'sitrus' then 20 when 'potion' then 20 when 'superpotion' then 40 when 'revive' then 75
    else (select c.price / 2 from public.pokehub_item_catalog c where c.code = p_item and c.kind in ('stone', 'cord', 'tm', 'held')) end;
$$;
revoke all on function public.pokehub_sell_price(text) from public, anon, authenticated;

notify pgrst, 'reload schema';
