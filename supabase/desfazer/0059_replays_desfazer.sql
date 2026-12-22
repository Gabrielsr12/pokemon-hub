-- Desfaz a migração 0059 (replays dos duelos). Os duelos, o placar e os pontos continuam; só as gravações somem.
drop function if exists public.pokehub_duel_replay_save(uuid, text, bigint, jsonb);
drop table if exists public.pokehub_duel_replays;
notify pgrst, 'reload schema';
