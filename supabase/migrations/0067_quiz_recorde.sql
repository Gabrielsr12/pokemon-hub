-- v100 (2026-12-23): Quem é esse Pokémon? paga em todo acerto.
-- Rode depois da 0066. Pode rodar de novo sem problema. Para desfazer: supabase/desfazer/0067_quiz_recorde_desfazer.sql.
--
-- p_streak = a sequência já com este acerto. Acima do recorde guardado em pokehub_scores paga 5 (até 300 por dia, em quiz_today);
-- até o recorde, ou depois das 300, paga 1, sem limite no dia. O intervalo de 1,5 s entre acertos pagos continua.
-- Sem p_streak (página da v99 ainda aberta) vale a regra antiga: 5 por acerto até 300.
-- A sequência vem do navegador, como já vinha o recorde: o máximo de 300 por dia nas moedas de 5 segue protegido aqui.
begin;
drop function if exists public.pokehub_coins_win(uuid, text, text);
drop function if exists public.pokehub_coins_win(uuid, text, text, int);
create function public.pokehub_coins_win(p_profile uuid, p_secret text, p_game text, p_streak int default null)
returns table (coins int, gained int, reason text, server_now timestamptz)
language plpgsql security definer set search_path = '' as $$
declare w public.pokehub_wallet; v_gain int := 0; v_why text := null; v_best int;
begin
  if not public.pokehub_check(p_profile, p_secret) then raise exception 'perfil invalido' using errcode = '42501'; end if;
  if p_game not in ('quiz', 'battle') then raise exception 'jogo invalido' using errcode = '22023'; end if;
  w := public.pokehub_wallet_lock(p_profile);

  if p_game = 'quiz' then
    if w.last_quiz_at is not null and now() - w.last_quiz_at < interval '1.5 seconds' then v_why := 'cooldown';
    elsif p_streak is null and w.quiz_today + 5 > 300 then v_why := 'limite';   -- página antiga: regra antiga
    else
      select s.best into v_best from public.pokehub_scores s where s.profile_id = p_profile and s.game = 'quiz';
      v_gain := case when p_streak is null or (p_streak > coalesce(v_best, 0) and w.quiz_today + 5 <= 300) then 5 else 1 end;
      update public.pokehub_wallet set quiz_today = quiz_today + case when v_gain = 5 then 5 else 0 end, last_quiz_at = now() where profile_id = p_profile;
    end if;
  else
    if w.battle_started_at is null or now() - w.battle_started_at > interval '3 hours' then v_why := 'sem_partida';
    elsif now() - w.battle_started_at < interval '15 seconds' then v_why := 'rapido';
    elsif w.battle_today + 100 > 1000 then v_why := 'limite';
    else v_gain := 100;
      update public.pokehub_wallet set battle_today = battle_today + 100 where profile_id = p_profile;
    end if;
    -- cada partida paga uma vez só (mesmo se foi rápida demais)
    if v_why is distinct from 'sem_partida' then
      update public.pokehub_wallet set battle_started_at = null where profile_id = p_profile;
    end if;
  end if;

  update public.pokehub_wallet as x set coins = x.coins + v_gain, earned = x.earned + v_gain, updated_at = now()
  where x.profile_id = p_profile returning x.coins into w.coins;
  return query select w.coins, v_gain, v_why, now();
end $$;
revoke all on function public.pokehub_coins_win(uuid, text, text, int) from public;
grant execute on function public.pokehub_coins_win(uuid, text, text, int) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
