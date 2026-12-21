-- Desfaz a migração 0053 (Doce Raro). Os níveis que já subiram continuam. Os Doces Raros que sobraram na bolsa
-- são devolvidos em PokéMoedas (200 cada) antes de o item sair do catálogo.
drop function if exists public.pokehub_rare_candy(uuid, text, bigint, int);
update public.pokehub_wallet w set coins = w.coins + i.qty * 200, updated_at = now()
  from public.pokehub_inventory i where i.item = 'rare-candy' and i.profile_id = w.profile_id and i.qty > 0;
delete from public.pokehub_inventory where item = 'rare-candy';
delete from public.pokehub_item_catalog where code = 'rare-candy';
alter table public.pokehub_item_catalog drop constraint if exists pokehub_item_catalog_kind_check;
alter table public.pokehub_item_catalog add constraint pokehub_item_catalog_kind_check check (kind in ('stone', 'cord', 'tm', 'hm', 'rod'));
notify pgrst, 'reload schema';
