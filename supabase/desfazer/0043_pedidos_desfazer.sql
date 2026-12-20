-- Desfaz a 0043 (v61, pedidos dos moradores). Os pedidos são apagados; os prêmios já pagos ficam.
drop function if exists public.pokehub_request_done(uuid, text, int);
drop function if exists public.pokehub_requests_state(uuid, text);
drop function if exists public.pokehub_req_json(uuid);
drop function if exists public.pokehub_req_npcs();
drop table if exists public.pokehub_requests;
notify pgrst, 'reload schema';
