-- Desfaz a 0036 (v41, Reide da semana). Apaga os chefes e o dano de cada treinador; moedas, bolas e diamantes ganhos ficam.
drop function if exists public.pokehub_raid_claim(uuid, text, date);
drop function if exists public.pokehub_raid_hit(uuid, text, int);
drop function if exists public.pokehub_raid_start(uuid, text);
drop function if exists public.pokehub_raid_state(uuid, text);
drop function if exists public.pokehub_raid_json(uuid);
drop function if exists public.pokehub_raid_mine(uuid, date);
drop function if exists public.pokehub_raid_boss(date);
drop function if exists public.pokehub_raid_week();
drop table if exists public.pokehub_raid_hit;
drop table if exists public.pokehub_raid;
notify pgrst, 'reload schema';
