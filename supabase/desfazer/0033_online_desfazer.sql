-- Desfaz a 0033 (v37, Treinadores online). Apaga a lista de presença.
drop function if exists public.pokehub_online(int);
drop function if exists public.pokehub_presence_bye(uuid, text);
drop function if exists public.pokehub_presence_ping(uuid, text, text);
drop table if exists public.pokehub_presence;
notify pgrst, 'reload schema';
