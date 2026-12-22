-- Desfaz a migração 0056 (itens de segurar). Todos os itens comprados, na bolsa ou com um Pokémon, são devolvidos
-- em PokéMoedas pelo preço da loja antes de saírem do catálogo.
drop trigger if exists pokehub_held_back on public.pokehub_catches;
drop function if exists public.pokehub_held_back();
drop function if exists public.pokehub_held_set(uuid, text, bigint, text);
drop function if exists public.pokehub_held_return(uuid, text);
update public.pokehub_wallet w set coins = w.coins + r.total, updated_at = now()
  from (select x.profile_id, sum(x.n * k.price)::int as total
        from (select i.profile_id, i.item, i.qty as n from public.pokehub_inventory i where i.qty > 0
              union all select c.profile_id, c.held, 1 from public.pokehub_catches c where c.held is not null) x
        join public.pokehub_item_catalog k on k.code = x.item and k.kind = 'held' group by x.profile_id) r
  where r.profile_id = w.profile_id;
create or replace function public.pokehub_team_moves(p_profile uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'species', c.species, 'level', c.level, 'moves', c.moves) order by u.ord), '[]'::jsonb)
  from public.pokehub_teams t, unnest(t.catches) with ordinality u(cid, ord) join public.pokehub_catches c on c.id = u.cid
  where t.profile_id = p_profile;
$$;
create or replace function public.pokehub_sell_price(p_item text)
returns int language sql stable security definer set search_path = '' as $$
  select case p_item
    when 'poke' then 5 when 'great' then 25 when 'ultra' then 50 when 'candy' then 5
    when 'oran' then 10 when 'sitrus' then 20 when 'potion' then 20 when 'superpotion' then 40 when 'revive' then 75
    else (select c.price / 2 from public.pokehub_item_catalog c where c.code = p_item and c.kind in ('stone', 'cord', 'tm')) end;
$$;
alter table public.pokehub_catches drop column if exists held;
delete from public.pokehub_inventory i using public.pokehub_item_catalog k where k.code = i.item and k.kind = 'held';
delete from public.pokehub_item_catalog where kind = 'held';
alter table public.pokehub_item_catalog drop constraint if exists pokehub_item_catalog_kind_check;
alter table public.pokehub_item_catalog add constraint pokehub_item_catalog_kind_check check (kind in ('stone', 'cord', 'tm', 'hm', 'rod', 'level'));
notify pgrst, 'reload schema';
