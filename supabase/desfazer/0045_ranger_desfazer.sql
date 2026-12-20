-- Desfaz a 0045 (v65, Laço Amigo). Apaga as saídas do dia e a contagem de amigos.
-- Pokémon já feitos amigos continuam no PC; PokéMoedas ganhas ficam.
drop function if exists public.pokehub_ranger_end(uuid, text, boolean, int);
drop function if exists public.pokehub_ranger_start(uuid, text, int);
drop function if exists public.pokehub_ranger_state(uuid, text);
drop function if exists public.pokehub_ranger_tier(int);
drop function if exists public.pokehub_ranger_json(public.pokehub_ranger);
drop function if exists public.pokehub_ranger_lock(uuid);
drop table if exists public.pokehub_ranger;
notify pgrst, 'reload schema';
