-- v104: dois pedidos de duelo do mesmo treinador ao mesmo tempo (toque duplo, dois aparelhos) abriam dois duelos.
-- Agora o segundo espera o primeiro. A regra do duelo não muda: quem começa outro abandona o anterior.
-- Para desfazer: supabase/desfazer/0069_um_duelo_por_vez_desfazer.sql

create or replace function public.pokehub_duel_start(p_profile uuid, p_secret text, p_opponent uuid)
 RETURNS TABLE(duel_id bigint, my_team integer[], their_team integer[], nickname text, avatar integer, abandoned boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me public.pokehub_teams; v_def int[]; v_id bigint; v_ab boolean; v_nick text; v_av int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_opponent is null or p_opponent = p_profile then raise exception 'escolha outro treinador' using errcode = '22023'; end if;
  -- um começo de duelo por vez para cada treinador: o segundo pedido espera o primeiro terminar e já o encontra para dar como perdido
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('pokehub_duel_start:' || p_profile::text, 0));
  select * into me from public.pokehub_teams t where t.profile_id = p_profile;
  if not found or cardinality(me.catches) <> 5 then raise exception 'registre seu time primeiro' using errcode = 'P0001'; end if;
  select x.species into v_def from public.pokehub_defense_teams x where x.profile_id = p_opponent;
  if not found or cardinality(v_def) <> 5 then raise exception 'adversario sem time' using errcode = 'P0001'; end if;
  perform public.pokehub_duel_sync();
  v_ab := public.pokehub_duel_abandon(p_profile);
  insert into public.pokehub_duels (challenger, defender, challenger_team, defender_team)
  values (p_profile, p_opponent, me.species, v_def) returning id into v_id;
  select p.nickname, p.avatar into v_nick, v_av from public.pokehub_profiles p where p.id = p_opponent;
  return query select v_id, me.species, v_def, v_nick, v_av, v_ab;
end $function$;

notify pgrst, 'reload schema';
