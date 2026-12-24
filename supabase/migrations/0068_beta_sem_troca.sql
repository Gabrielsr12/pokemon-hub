-- v102 (2026-12-24): o Pokémon do ovo misterioso da beta (origin = 'beta', 0065) não pode ser trocado,
-- para ninguém criar outra conta só para passar o lendário para a principal.
-- Rode depois da 0067. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0068_beta_sem_troca_desfazer.sql.
-- Ninguém perde Pokémon: cada um fica com o dono atual. Só a proposta de troca muda; o erro novo é 'pokemon preso ao dono'.
-- Propostas abertas com um deles são encerradas aqui, então pokehub_trade_respond não precisa mudar.
begin;
create or replace function public.pokehub_trade_propose(p_profile uuid, p_secret text, p_to uuid, p_offer bigint, p_want bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.pokehub_catches; b public.pokehub_catches; v_open int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_to is null or p_to = p_profile then raise exception 'escolha outro treinador' using errcode = '22023'; end if;
  perform public.pokehub_trade_expire();
  select * into a from public.pokehub_catches x where x.id = p_offer and x.profile_id = p_profile;
  select * into b from public.pokehub_catches x where x.id = p_want and x.profile_id = p_to;
  if a.id is null or b.id is null then raise exception 'pokemon nao encontrado' using errcode = 'P0002'; end if;
  -- v102: quem nasceu do ovo da beta não troca de dono
  if a.origin = 'beta' or b.origin = 'beta' then raise exception 'pokemon preso ao dono' using errcode = 'P0001'; end if;
  select count(*) into v_open from public.pokehub_trades t where t.from_profile = p_profile and t.status = 'aberta';
  if v_open >= 5 then raise exception 'muitas propostas' using errcode = 'P0001'; end if;
  if exists (select 1 from public.pokehub_trades t where t.status = 'aberta' and t.from_profile = p_profile and t.offer_catch = p_offer) then
    raise exception 'ja oferecido' using errcode = 'P0001';
  end if;
  insert into public.pokehub_trades (from_profile, to_profile, offer_catch, want_catch, offer_species, want_species, offer_shiny, want_shiny, offer_level, want_level)
  values (p_profile, p_to, a.id, b.id, a.species, b.species, a.shiny, b.shiny, a.level, b.level);
  return public.pokehub_trade_json(p_profile);
end $$;

update public.pokehub_trades t set status = 'invalida', done_at = now()
where t.status = 'aberta' and exists (select 1 from public.pokehub_catches c where c.origin = 'beta' and c.id in (t.offer_catch, t.want_catch));

notify pgrst, 'reload schema';
commit;
