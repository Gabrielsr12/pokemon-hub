-- Desfaz a 0042 (v59, Modo História capítulo 1). O progresso da história é apagado; os prêmios já pagos ficam.
drop function if exists public.pokehub_story_done(uuid, text, int);
drop function if exists public.pokehub_story_start(uuid, text, int);
drop function if exists public.pokehub_story_state(uuid, text);
drop function if exists public.pokehub_story_json(public.pokehub_story);
drop function if exists public.pokehub_story_lock(uuid);
drop table if exists public.pokehub_story;
notify pgrst, 'reload schema';
