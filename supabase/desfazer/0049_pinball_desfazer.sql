-- Desfaz a 0049 (Pinball da Vila, v69). Os Pokémon que já foram para o PC (origin 'pinball') continuam lá.
drop function if exists public.pokehub_pinball_state(uuid, text);
drop function if exists public.pokehub_pinball_start(uuid, text);
drop function if exists public.pokehub_pinball_end(uuid, text, int, int);
drop function if exists public.pokehub_pinball_json(public.pokehub_pinball);
drop function if exists public.pokehub_pinball_lock(uuid);
drop table if exists public.pokehub_pinball;
notify pgrst, 'reload schema';
