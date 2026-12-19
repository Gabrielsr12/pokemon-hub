-- Desfaz a 0030 (v34, Parceiro que te segue). Apaga só o que ela criou; Pokémon, moedas e itens ganhos ficam.
drop function if exists public.pokehub_partner_find(uuid, text);
drop function if exists public.pokehub_partner_set(uuid, text, bigint);
drop function if exists public.pokehub_partner_state(uuid, text);
drop function if exists public.pokehub_partner_json(public.pokehub_partner);
drop function if exists public.pokehub_partner_lock(uuid);
drop table if exists public.pokehub_partner;
notify pgrst, 'reload schema';
