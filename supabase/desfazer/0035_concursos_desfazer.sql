-- Desfaz a 0035 (v40, Concurso Pokémon). Apaga as fitas e o estado dos concursos; moedas ganhas ficam.
drop function if exists public.pokehub_contest_end(uuid, text, int);
drop function if exists public.pokehub_contest_start(uuid, text, text, int);
drop function if exists public.pokehub_contest_state(uuid, text);
drop function if exists public.pokehub_contest_json(uuid, public.pokehub_contest);
drop function if exists public.pokehub_contest_lock(uuid);
drop table if exists public.pokehub_contest_ribbons;
drop table if exists public.pokehub_contest;
notify pgrst, 'reload schema';
