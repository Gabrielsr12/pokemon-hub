-- v75 (2026-12-21): Doce Raro no Market (pedido do Gabriel). Rode depois da 0052. Pode rodar de novo sem problema.
--
-- O Doce Raro é comprado no Market (pokehub_item_buy, 200 PokéMoedas, até 99 na bolsa) e usado no PC:
--   * cada Doce Raro sobe 1 nível do Pokémon na hora (até o nível 100) e zera o XP do nível;
--   * dá para usar de 1 a 10 por vez; o servidor confere o dono, a quantidade na bolsa e o nível 100;
--   * a evolução por nível continua sendo pelo botão Evoluir do PC (o aviso "pode evoluir" aparece sozinho).
-- Não se vende de volta no Market (pokehub_sell_price não muda).

alter table public.pokehub_item_catalog drop constraint if exists pokehub_item_catalog_kind_check;
alter table public.pokehub_item_catalog add constraint pokehub_item_catalog_kind_check check (kind in ('stone', 'cord', 'tm', 'hm', 'rod', 'level'));
insert into public.pokehub_item_catalog (code, kind, move, price, compat) values ('rare-candy', 'level', null, 200, null)
on conflict (code) do update set kind = excluded.kind, price = excluded.price;

-- usa p_qty Doces Raros no Pokémon p_catch. Erros: 'nao encontrado', 'quantidade invalida', 'sem item', 'nivel maximo'
create or replace function public.pokehub_rare_candy(p_profile uuid, p_secret text, p_catch bigint, p_qty int default 1)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.pokehub_catches; v_have int; v_n int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_qty is null or p_qty < 1 or p_qty > 10 then raise exception 'quantidade invalida' using errcode = '22023'; end if;
  select * into c from public.pokehub_catches x where x.id = p_catch and x.profile_id = p_profile for update;
  if c.id is null then raise exception 'nao encontrado' using errcode = 'P0001'; end if;
  if c.level >= 100 then raise exception 'nivel maximo' using errcode = 'P0001'; end if;
  select i.qty into v_have from public.pokehub_inventory i where i.profile_id = p_profile and i.item = 'rare-candy' for update;
  v_have := coalesce(v_have, 0);
  if v_have < 1 then raise exception 'sem item' using errcode = 'P0001'; end if;
  v_n := least(p_qty, v_have, 100 - c.level);
  update public.pokehub_inventory i set qty = i.qty - v_n where i.profile_id = p_profile and i.item = 'rare-candy';
  update public.pokehub_catches x set level = c.level + v_n, xp = 0 where x.id = c.id;
  return public.pokehub_items_json(p_profile) || jsonb_build_object('catch_id', c.id, 'used', v_n, 'level', c.level + v_n, 'xp', 0);
end $$;
revoke all on function public.pokehub_rare_candy(uuid, text, bigint, int) from public;
grant execute on function public.pokehub_rare_candy(uuid, text, bigint, int) to anon, authenticated;

notify pgrst, 'reload schema';
