-- Desfaz a 0039 (v46, Evento do mês). Apaga os pontos e prêmios marcados do evento.
-- Prêmios já entregues (moedas, Ultra Balls, Diamantes e Pokémon estrela no PC) continuam.
drop function if exists public.pokehub_event_claim(uuid, text, int);
drop function if exists public.pokehub_event_state(uuid, text);
drop function if exists public.pokehub_event_json(public.pokehub_event);
drop function if exists public.pokehub_event_lock(uuid);
drop function if exists public.pokehub_event_live(uuid, text);
drop function if exists public.pokehub_event_def(int);
drop function if exists public.pokehub_event_ym();
drop table if exists public.pokehub_event;
notify pgrst, 'reload schema';
