-- Desfaz a migração 0057 (Copa dos Amigos). Os duelos, os pontos de batalha e os prêmios já resgatados continuam.
-- Apaga as chaves, as inscrições e a lista de campeões.
drop function if exists public.pokehub_cup_claim(uuid, text);
drop function if exists public.pokehub_cup_end(uuid, text, bigint, bigint, boolean, int, int, int, int);
drop function if exists public.pokehub_cup_start(uuid, text, bigint);
drop function if exists public.pokehub_cup_join(uuid, text, boolean);
drop function if exists public.pokehub_cup_state(uuid, text);
drop function if exists public.pokehub_cup_json(uuid);
drop function if exists public.pokehub_cup_side(bigint, uuid, int, int);
drop function if exists public.pokehub_cup_pending(uuid);
drop function if exists public.pokehub_cup_places(uuid);
drop function if exists public.pokehub_cup_sync();
drop function if exists public.pokehub_cup_draw(date);
drop function if exists public.pokehub_cup_prizes();
drop function if exists public.pokehub_cup_cpus();
drop function if exists public.pokehub_cup_at(date);
drop function if exists public.pokehub_cup_week();
drop function if exists public.pokehub_cup_clock();
drop table if exists public.pokehub_cup_plays;
drop table if exists public.pokehub_cup_matches;
drop table if exists public.pokehub_cup_entries;
drop table if exists public.pokehub_cups;
notify pgrst, 'reload schema';
