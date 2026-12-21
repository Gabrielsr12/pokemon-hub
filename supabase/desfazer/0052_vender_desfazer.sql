-- Desfaz a migração 0052 (venda no Market). As PokéMoedas já ganhas com vendas continuam na carteira.
drop function if exists public.pokehub_market_sell(uuid, text, text, int);
drop function if exists public.pokehub_sell_state(uuid, text);
drop function if exists public.pokehub_sell_price(text);
drop function if exists public.pokehub_sell_lock(uuid);
drop table if exists public.pokehub_sell;
notify pgrst, 'reload schema';
