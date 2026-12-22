-- Desfaz a migração 0055 (temporada mensal). Os duelos, os pontos de batalha e os prêmios já resgatados continuam.
-- Apaga a classificação guardada das temporadas passadas e o registro de quem resgatou: se a 0055 rodar de novo
-- depois disto, os prêmios já pagos poderiam ser resgatados outra vez.
drop function if exists public.pokehub_season_claim(uuid, text);
drop function if exists public.pokehub_season_state(uuid, text);
drop function if exists public.pokehub_season_json(uuid);
drop function if exists public.pokehub_season_pending(uuid);
drop function if exists public.pokehub_season_close();
drop function if exists public.pokehub_season_rows(date);
drop function if exists public.pokehub_season_podium();
drop function if exists public.pokehub_season_tiers();
drop function if exists public.pokehub_season_at(date);
drop function if exists public.pokehub_season_now();
drop function if exists public.pokehub_season_first();
drop table if exists public.pokehub_season_claims;
drop table if exists public.pokehub_season_final;
drop index if exists public.pokehub_duels_rated_ended_idx;
notify pgrst, 'reload schema';
