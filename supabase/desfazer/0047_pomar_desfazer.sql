-- Desfaz a 0047 (v67, Pomar de Frutas). Apaga os canteiros plantados e as frutas guardadas.
-- Doces, PokéMoedas e frutas já postas na bolsa de batalha ficam.
drop function if exists public.pokehub_orchard_use(uuid, text, text, text, int);
drop function if exists public.pokehub_orchard_harvest(uuid, text, int);
drop function if exists public.pokehub_orchard_water(uuid, text, int);
drop function if exists public.pokehub_orchard_plant(uuid, text, int, text);
drop function if exists public.pokehub_orchard_state(uuid, text);
drop function if exists public.pokehub_orchard_json(uuid);
drop function if exists public.pokehub_orchard_stage(public.pokehub_orchard_plot);
drop function if exists public.pokehub_berry_info(text);
drop table if exists public.pokehub_berry;
drop table if exists public.pokehub_orchard_plot;
notify pgrst, 'reload schema';
