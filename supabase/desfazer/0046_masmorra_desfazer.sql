-- Desfaz a 0046 (v66, Masmorra Misteriosa). Apaga as expedições do dia e os recordes.
-- PokéMoedas, Ultra Balls e níveis já ganhos ficam.
drop function if exists public.pokehub_dungeon_end(uuid, text, int, int, boolean);
drop function if exists public.pokehub_dungeon_start(uuid, text, bigint);
drop function if exists public.pokehub_dungeon_state(uuid, text);
drop function if exists public.pokehub_dungeon_json(public.pokehub_dungeon);
drop function if exists public.pokehub_dungeon_lock(uuid);
drop table if exists public.pokehub_dungeon;
notify pgrst, 'reload schema';
