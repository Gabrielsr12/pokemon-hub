-- Desfaz a 0050 (Café da Vila, v70). As PokéMoedas e doces já ganhos continuam.
drop function if exists public.pokehub_cafe_state(uuid, text);
drop function if exists public.pokehub_cafe_start(uuid, text);
drop function if exists public.pokehub_cafe_end(uuid, text, int, int);
drop function if exists public.pokehub_cafe_json(public.pokehub_cafe);
drop function if exists public.pokehub_cafe_lock(uuid);
drop table if exists public.pokehub_cafe;
notify pgrst, 'reload schema';
