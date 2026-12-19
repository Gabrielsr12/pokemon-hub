-- Desfaz a 0037 (v43, Escavação e fósseis). Apaga as escavações do dia e os fósseis guardados.
-- Pokémon já revividos continuam no PC; pedras e PokéMoedas ganhas ficam.
drop function if exists public.pokehub_fossil_revive(uuid, text, text);
drop function if exists public.pokehub_dig_end(uuid, text, int[]);
drop function if exists public.pokehub_dig_start(uuid, text);
drop function if exists public.pokehub_dig_pick(boolean);
drop function if exists public.pokehub_dig_state(uuid, text);
drop function if exists public.pokehub_dig_json(uuid, public.pokehub_dig);
drop function if exists public.pokehub_dig_lock(uuid);
drop function if exists public.pokehub_fossil_species(text);
drop table if exists public.pokehub_fossil;
drop table if exists public.pokehub_dig;
notify pgrst, 'reload schema';
