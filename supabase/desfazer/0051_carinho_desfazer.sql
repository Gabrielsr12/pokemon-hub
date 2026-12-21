-- Desfaz a 0051 (Carinho e amizade, v71). A amizade que os Pokémon ganharam continua.
drop function if exists public.pokehub_amie_state(uuid, text);
drop function if exists public.pokehub_amie_act(uuid, text, bigint, text, int, text);
drop function if exists public.pokehub_amie_gift(uuid, text, bigint);
drop function if exists public.pokehub_amie_json(public.pokehub_amie);
drop function if exists public.pokehub_amie_lock(uuid);
drop table if exists public.pokehub_amie;
notify pgrst, 'reload schema';
