-- Desfaz a 0029 (v33, Pesca no Lago). Apaga só o que ela criou; Pokémon pescados e varas compradas ficam no inventário.
drop function if exists public.pokehub_fish_end(uuid, text, boolean);
drop function if exists public.pokehub_fish_cast(uuid, text, text);
drop function if exists public.pokehub_fish_state(uuid, text);
drop function if exists public.pokehub_fish_json(public.pokehub_fishing);
drop function if exists public.pokehub_fish_pool(text);
drop function if exists public.pokehub_fish_lock(uuid);
drop table if exists public.pokehub_fishing;
notify pgrst, 'reload schema';
