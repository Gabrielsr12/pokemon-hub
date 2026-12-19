-- Desfaz a 0038 (v44, Creche Pokémon). Tira os pais da creche (eles continuam no PC).
-- Pokémon que já nasceram de ovos da creche continuam no PC.
drop function if exists public.pokehub_daycare_collect(uuid, text);
drop function if exists public.pokehub_daycare_set(uuid, text, bigint, bigint);
drop function if exists public.pokehub_daycare_state(uuid, text);
drop function if exists public.pokehub_daycare_json(uuid, public.pokehub_daycare);
drop function if exists public.pokehub_daycare_compat(int, int);
drop function if exists public.pokehub_daycare_lock(uuid);
drop function if exists public.pokehub_base_species(int);
drop table if exists public.pokehub_daycare;
notify pgrst, 'reload schema';
