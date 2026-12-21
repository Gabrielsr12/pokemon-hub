-- Desfaz a 0048 (Concurso de Insetos, v68). Os insetos que já foram para o PC (origin 'insetos') continuam lá.
drop function if exists public.pokehub_bug_state(uuid, text);
drop function if exists public.pokehub_bug_start(uuid, text);
drop function if exists public.pokehub_bug_throw(uuid, text, int, numeric);
drop function if exists public.pokehub_bug_end(uuid, text, int);
drop function if exists public.pokehub_bug_claim(uuid);
drop function if exists public.pokehub_bug_json(public.pokehub_bug_run);
drop function if exists public.pokehub_bug_lock(uuid);
drop function if exists public.pokehub_bug_pool();
drop table if exists public.pokehub_bug_week;
drop table if exists public.pokehub_bug_run;
notify pgrst, 'reload schema';
