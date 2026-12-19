-- Desfaz a 0032 (v36, Equipe Eclipse). Apaga o estado do trio de vilões; prêmios já ganhos ficam.
drop function if exists public.pokehub_villain_win(uuid, text);
drop function if exists public.pokehub_villain_start(uuid, text);
drop function if exists public.pokehub_villain_state(uuid, text);
drop function if exists public.pokehub_villain_json(public.pokehub_villain);
drop function if exists public.pokehub_villain_lock(uuid);
drop table if exists public.pokehub_villain;
notify pgrst, 'reload schema';
